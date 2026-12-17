const mongoose = require("mongoose");

const registrationSchema = new mongoose.Schema(
  {
    studentId: { type: String, required: true, trim: true },
    studentName: { type: String, required: true, trim: true },
    department: { type: String, required: true },
    email: { type: String, required: true },
    eventId: { type: String, required: true },
    status: { type: String, enum: ["Confirmed", "Waiting", "Cancelled"], required: true },
    promoted: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    isDeleted: { type: Boolean, default: false },
    registeredAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Unique studentId + eventId only for active registrations
registrationSchema.index(
  { studentId: 1, eventId: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

// Query index
registrationSchema.index({ eventId: 1, status: 1 });

module.exports = mongoose.model("Registration", registrationSchema);