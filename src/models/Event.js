const mongoose = require("mongoose");

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d$/;

const eventSchema = new mongoose.Schema(
  {
    eventId: { type: String, required: [true, "eventId is required"], trim: true },
    name: { type: String, required: [true, "name is required"], trim: true },
    description: { type: String, default: "" },
    seats: { type: Number, required: [true, "seats is required"], min: [1, "seats must be at least 1"] },
    startTime: { type: String, required: true, match: [timeRegex, "startTime must be HH:MM"] },
    endTime: { type: String, required: true, match: [timeRegex, "endTime must be HH:MM"] },
    confirmedCount: { type: Number, default: 0, min: 0 },
    isDeleted: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Unique eventId, ignoring soft-deleted events
eventSchema.index({ eventId: 1 }, { unique: true, partialFilterExpression: { isDeleted: false } });

module.exports = mongoose.model("Event", eventSchema);