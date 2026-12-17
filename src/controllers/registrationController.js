const mongoose = require("mongoose");
const Event = require("../models/Event");
const Student = require("../models/Student");
const Registration = require("../models/Registration");
const AppError = require("../utils/AppError");
const asyncHandler = require("../middleware/asyncHandler");
const { logAudit } = require("../utils/audit");
const { overlaps } = require("../utils/time");

const DEPARTMENTS = ["CSE", "ECE", "CSM", "IT", "EEE", "MECH", "CIVIL"];

// ---------- helpers ----------

// Atomic: takes a seat only if one is free (no double booking)
const claimSeat = (eventId) =>
  Event.findOneAndUpdate(
    { eventId, isDeleted: false, $expr: { $lt: ["$confirmedCount", "$seats"] } },
    { $inc: { confirmedCount: 1 } },
    { new: true }
  );

const releaseSeat = (eventId) =>
  Event.updateOne({ eventId }, { $inc: { confirmedCount: -1 } });

// Finds a CONFIRMED registration of the student that overlaps the given event
const findClash = async (studentId, event) => {
  const confirmed = await Registration.find({
    studentId, status: "Confirmed", isActive: true, isDeleted: false,
  });
  if (confirmed.length === 0) return null;
  const events = await Event.find({
    eventId: { $in: confirmed.map((r) => r.eventId) }, isDeleted: false,
  });
  for (const reg of confirmed) {
    const other = events.find((e) => e.eventId === reg.eventId);
    if (other && other.eventId !== event.eventId && overlaps(other, event)) {
      return { event: other, reg };
    }
  }
  return null;
};

// Waiting position per registration (first come, first served)
const waitingPositions = async () => {
  const waiting = await Registration.find({
    status: "Waiting", isActive: true, isDeleted: false,
  }).sort({ registeredAt: 1, _id: 1 });
  const counters = {};
  const map = {};
  waiting.forEach((r) => {
    counters[r.eventId] = (counters[r.eventId] || 0) + 1;
    map[String(r._id)] = counters[r.eventId];
  });
  return map;
};

// Promote the first waiting student who has no clash. Skipped students keep their place.
const promoteNext = async (eventId) => {
  const skipped = [];
  const event = await Event.findOne({ eventId });
  const waiting = await Registration.find({
    eventId, status: "Waiting", isActive: true, isDeleted: false,
  }).sort({ registeredAt: 1, _id: 1 });

  for (const w of waiting) {
    if (await findClash(w.studentId, event)) {
      skipped.push(w.studentId);
      continue;
    }
    const seat = await claimSeat(eventId);
    if (!seat) break;
    const updated = await Registration.findOneAndUpdate(
      { _id: w._id, status: "Waiting", isActive: true },
      { status: "Confirmed", promoted: true },
      { new: true }
    );
    if (!updated) {
      await releaseSeat(eventId);
      continue;
    }
    await logAudit("registrations", w._id, "UPDATE",
      { status: "Waiting" }, { status: "Confirmed", promoted: true });
    return { promoted: w.studentId, skipped };
  }
  return { promoted: null, skipped };
};

const upsertStudent = (s) =>
  Student.findOneAndUpdate(
    { studentId: s.studentId },
    { $set: { name: s.studentName, department: s.department, email: s.email } },
    { upsert: true, new: true }
  );

// ---------- controllers ----------

exports.upsertStudent = upsertStudent;

exports.getRegistrations = asyncHandler(async (req, res) => {
  const filter = { isDeleted: false };
  ["studentId", "eventId", "status", "department"].forEach((f) => {
    if (req.query[f]) filter[f] = req.query[f];
  });
  const regs = await Registration.find(filter).sort({ registeredAt: 1, _id: 1 }).lean();
  const positions = await waitingPositions();
  const data = regs.map((r) => ({ ...r, waitingPosition: positions[String(r._id)] || null }));
  res.status(200).json({ success: true, data });
});

exports.createRegistration = asyncHandler(async (req, res) => {
  const studentId = String(req.body.studentId || "").trim();
  const studentName = String(req.body.studentName || "").trim();
  const department = req.body.department;
  const email = String(req.body.email || "").trim();
  const eventId = req.body.eventId;

  if (!studentId || !studentName || !department || !email || !eventId) {
    throw new AppError(400, "VALIDATION_ERROR", "studentId, studentName, department, email and eventId are required");
  }
  if (!/^[A-Za-z0-9-]{2,20}$/.test(studentId)) {
    throw new AppError(400, "VALIDATION_ERROR", "Student ID must be 2-20 characters (letters, numbers or hyphen)");
  }
  if (!/^[A-Za-z][A-Za-z .'-]{1,59}$/.test(studentName)) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid student name");
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid email address");
  }
  if (!DEPARTMENTS.includes(department)) {
    throw new AppError(400, "VALIDATION_ERROR", "Invalid department");
  }

  const event = await Event.findOne({ eventId, isDeleted: false });
  if (!event) throw new AppError(404, "NOT_FOUND", "Event not found");

  const existing = await Registration.findOne({ studentId, eventId, isActive: true, isDeleted: false });
  if (existing) throw new AppError(409, "DUPLICATE", "This student is already registered for this event");

  let status = "Waiting";
  const clash = await findClash(studentId, event);

  if (clash) {
    // A clash only matters if the student would be Confirmed.
    // If the event is full, waiting is allowed.
    const fresh = await Event.findOne({ eventId });
    if (fresh.confirmedCount < fresh.seats) {
      throw new AppError(409, "TIME_CLASH", `${clash.reg.studentName} already has ${clash.event.eventId} at this time`);
    }
  } else {
    const seat = await claimSeat(eventId);
    if (seat) status = "Confirmed";
  }

  let reg;
  try {
    await upsertStudent({ studentId, studentName, department, email });
    reg = await Registration.create({ studentId, studentName, department, email, eventId, status });
  } catch (err) {
    if (status === "Confirmed") await releaseSeat(eventId);
    throw err;
  }

  await logAudit("registrations", reg._id, "CREATE", null, reg.toObject());
  const positions = await waitingPositions();
  res.status(201).json({
    success: true,
    data: { ...reg.toObject(), waitingPosition: positions[String(reg._id)] || null },
  });
});

exports.cancelRegistration = asyncHandler(async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) throw new AppError(400, "VALIDATION_ERROR", "Invalid registration id");

  const exists = await Registration.findOne({ _id: id, isDeleted: false });
  if (!exists) throw new AppError(404, "NOT_FOUND", "Registration not found");

  // Atomic: only one request can cancel it
  const old = await Registration.findOneAndUpdate(
    { _id: id, isActive: true, isDeleted: false },
    { status: "Cancelled", isActive: false },
    { new: false }
  );
  if (!old) throw new AppError(409, "ALREADY_CANCELLED", "Registration is already cancelled");

  await logAudit("registrations", id, "UPDATE",
    { status: old.status, isActive: true }, { status: "Cancelled", isActive: false });

  let result = { promoted: null, skipped: [] };
  if (old.status === "Confirmed") {
    await releaseSeat(old.eventId);
    result = await promoteNext(old.eventId);
  }

  res.status(200).json({
    success: true,
    data: { cancelled: old.studentId, skipped: result.skipped, promoted: result.promoted },
  });
});