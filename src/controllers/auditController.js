const AuditLog = require("../models/AuditLog");
const asyncHandler = require("../middleware/asyncHandler");

// GET /auditlogs?recordId=<id>
exports.getAuditLogs = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.recordId) filter.recordId = req.query.recordId;
  const logs = await AuditLog.find(filter).sort({ time: 1 });
  res.status(200).json({ success: true, data: logs });
});