const Student = require("../models/Student");
const asyncHandler = require("../middleware/asyncHandler");

// GET /students  or  GET /students?studentId=103
exports.getStudents = asyncHandler(async (req, res) => {
  const filter = { isDeleted: false };
  if (req.query.studentId) filter.studentId = req.query.studentId;
  const students = await Student.find(filter).sort({ studentId: 1 });
  res.status(200).json({ success: true, data: students });
});