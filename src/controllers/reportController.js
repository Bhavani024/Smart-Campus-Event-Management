const Registration = require("../models/Registration");
const Event = require("../models/Event");
const asyncHandler = require("../middleware/asyncHandler");

exports.eventReport = asyncHandler(async (req, res) => {
  const match = { $match: { isDeleted: false, isActive: true } };

  // Pipeline 1: confirmed and waiting count by event and department
  const perEvent = Registration.aggregate([
    match,
    {
      $group: {
        _id: { eventId: "$eventId", department: "$department" },
        confirmed: { $sum: { $cond: [{ $eq: ["$status", "Confirmed"] }, 1, 0] } },
        waiting: { $sum: { $cond: [{ $eq: ["$status", "Waiting"] }, 1, 0] } },
      },
    },
    { $sort: { "_id.department": 1 } },
    {
      $group: {
        _id: "$_id.eventId",
        confirmed: { $sum: "$confirmed" },
        waiting: { $sum: "$waiting" },
        byDepartment: {
          $push: { department: "$_id.department", confirmed: "$confirmed", waiting: "$waiting" },
        },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  // Pipeline 2: overall totals
  const totals = Registration.aggregate([
    match,
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);

  const [rows, totalRows, events] = await Promise.all([
    perEvent,
    totals,
    Event.find({ isDeleted: false }).lean(),
  ]);

  const data = {
    totalEvents: events.length,
    confirmedAll: (totalRows.find((t) => t._id === "Confirmed") || {}).count || 0,
    waitingAll: (totalRows.find((t) => t._id === "Waiting") || {}).count || 0,
    events: events
      .sort((a, b) => a.eventId.localeCompare(b.eventId))
      .map((e) => {
        const row = rows.find((r) => r._id === e.eventId);
        return {
          eventId: e.eventId,
          name: e.name,
          seats: e.seats,
          confirmed: row ? row.confirmed : 0,
          waiting: row ? row.waiting : 0,
          byDepartment: row ? row.byDepartment : [],
        };
      }),
  };

  res.status(200).json({ success: true, data });
});