const AuditLog = require("../models/AuditLog");

exports.logAudit = async (collectionName, recordId, action, oldValue, newValue) => {
  try {
    await AuditLog.create({
      collectionName,
      recordId: String(recordId),
      action,
      oldValue,
      newValue,
    });
  } catch (err) {
    console.error("Audit log failed:", err.message);
  }
};