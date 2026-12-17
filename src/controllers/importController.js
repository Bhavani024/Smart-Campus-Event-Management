const Event = require("../models/Event");
const Registration = require("../models/Registration");
const AppError = require("../utils/AppError");
const asyncHandler = require("../middleware/asyncHandler");
const { logAudit } = require("../utils/audit");
const { upsertStudent } = require("./registrationController");

// Body: [ ...registrations ]  OR  { registrations: [ ... ] }  (Phase 1 LocalStorage data)
exports.importData = asyncHandler(async (req, res) => {
  const list = Array.isArray(req.body) ? req.body : req.body.registrations;
  if (!Array.isArray(list)) {
    throw new AppError(400, "VALIDATION_ERROR", "Send an array or { registrations: [...] }");
  }

  let added = 0;
  let skipped = 0;
  const rejected = [];
  const touched = new Set();
  const sorted = [...list].sort((a, b) => new Date(a.registeredAt) - new Date(b.registeredAt));

  for (const item of sorted) {
    const id = item.studentId;

    if (!item.studentId || !item.studentName || !item.department || !item.email || !item.eventId) {
      rejected.push({ id, reason: "Missing required fields" });
      continue;
    }
    if (!["Confirmed", "Waiting", "Cancelled"].includes(item.status)) {
      rejected.push({ id, reason: "Invalid status" });
      continue;
    }
    const event = await Event.findOne({ eventId: item.eventId, isDeleted: false });
    if (!event) {
      rejected.push({ id, reason: "Event not found" });
      continue;
    }

    const when = new Date(item.registeredAt);
    const registeredAt = isNaN(when) ? new Date() : when;
    const active = item.status !== "Cancelled";

    // Natural key: studentId + eventId (active). Cancelled rows also match on time.
    const filter = active
      ? { studentId: id, eventId: item.eventId, isActive: true, isDeleted: false }
      : { studentId: id, eventId: item.eventId, status: "Cancelled", registeredAt };

    if (await Registration.findOne(filter)) {
      skipped++;
      continue;
    }

    await upsertStudent(item);
    const reg = await Registration.create({
      studentId: id,
      studentName: item.studentName,
      department: item.department,
      email: item.email,
      eventId: item.eventId,
      status: item.status,
      isActive: active,
      registeredAt,
    });
    await logAudit("registrations", reg._id, "CREATE", null, reg.toObject());
    touched.add(item.eventId);
    added++;
  }

  // Keep the seat counters correct after import
  for (const eventId of touched) {
    const count = await Registration.countDocuments({
      eventId, status: "Confirmed", isActive: true, isDeleted: false,
    });
    await Event.updateOne({ eventId }, { confirmedCount: count });
  }

  res.status(200).json({ success: true, data: { added, skipped, rejected } });
});