const mongoose = require("mongoose");
const Event = require("../models/Event");
const AppError = require("../utils/AppError");
const asyncHandler = require("../middleware/asyncHandler");
const { logAudit } = require("../utils/audit");
const { toMinutes } = require("../utils/time");

const FIELDS = ["eventId", "name", "description", "seats", "startTime", "endTime"];

// Accepts either eventId (E101) or the MongoDB _id
const findEvent = async (id) => {
  const or = [{ eventId: id }];
  if (mongoose.isValidObjectId(id)) or.push({ _id: id });
  const event = await Event.findOne({ isDeleted: false, $or: or });
  if (!event) throw new AppError(404, "NOT_FOUND", "Event not found");
  return event;
};

exports.getEvents = asyncHandler(async (req, res) => {
  const events = await Event.find({ isDeleted: false }).sort({ eventId: 1 });
  res.status(200).json({ success: true, data: events });
});

exports.getEvent = asyncHandler(async (req, res) => {
  const event = await findEvent(req.params.id);
  res.status(200).json({ success: true, data: event });
});

exports.createEvent = asyncHandler(async (req, res) => {
  const body = {};
  FIELDS.forEach((f) => {
    if (req.body[f] !== undefined) body[f] = req.body[f];
  });

  if (body.startTime && body.endTime && toMinutes(body.startTime) >= toMinutes(body.endTime)) {
    throw new AppError(400, "VALIDATION_ERROR", "startTime must be before endTime");
  }
  const event = await Event.create(body);
  await logAudit("events", event._id, "CREATE", null, event.toObject());
  res.status(201).json({ success: true, data: event });
});

exports.updateEvent = asyncHandler(async (req, res) => {
  const event = await findEvent(req.params.id);
  const oldValue = event.toObject();

  FIELDS.forEach((f) => {
    if (req.body[f] !== undefined) event[f] = req.body[f];
  });

  if (toMinutes(event.startTime) >= toMinutes(event.endTime)) {
    throw new AppError(400, "VALIDATION_ERROR", "startTime must be before endTime");
  }
  if (event.seats < event.confirmedCount) {
    throw new AppError(400, "VALIDATION_ERROR", "seats cannot be less than confirmed registrations");
  }
  await event.save();
  await logAudit("events", event._id, "UPDATE", oldValue, event.toObject());
  res.status(200).json({ success: true, data: event });
});

// Soft delete: the record stays in MongoDB with isDeleted: true
exports.deleteEvent = asyncHandler(async (req, res) => {
  const event = await findEvent(req.params.id);
  const oldValue = event.toObject();
  event.isDeleted = true;
  await event.save();
  await logAudit("events", event._id, "DELETE", oldValue, event.toObject());
  res.status(200).json({ success: true, data: { deleted: event.eventId } });
});