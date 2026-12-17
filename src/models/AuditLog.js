const mongoose = require("mongoose");

// "collection" is a reserved Mongoose key, so the field is named collectionName
const auditSchema = new mongoose.Schema({
  collectionName: String,
  recordId: String,
  action: { type: String, enum: ["CREATE", "UPDATE", "DELETE"] },
  oldValue: mongoose.Schema.Types.Mixed,
  newValue: mongoose.Schema.Types.Mixed,
  time: { type: Date, default: Date.now },
});

auditSchema.index({ recordId: 1 });

module.exports = mongoose.model("AuditLog", auditSchema, "auditlogs");