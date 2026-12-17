const router = require("express").Router();
const mongoose = require("mongoose");
const idempotency = require("../middleware/idempotency");
const event = require("../controllers/eventController");
const registration = require("../controllers/registrationController");
const student = require("../controllers/studentController");
const report = require("../controllers/reportController");
const imp = require("../controllers/importController");
const audit = require("../controllers/auditController");
router.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    data: { server: "up", db: mongoose.connection.readyState === 1 ? "connected" : "disconnected" },
  });
});

router.get("/events", event.getEvents);
router.post("/events", idempotency, event.createEvent);
router.get("/events/:id", event.getEvent);
router.patch("/events/:id", event.updateEvent);
router.delete("/events/:id", event.deleteEvent);
router.get("/registrations", registration.getRegistrations);
router.post("/registrations", idempotency, registration.createRegistration);
router.patch("/registrations/:id/cancel", registration.cancelRegistration);

router.get("/students", student.getStudents);
router.get("/reports/events", report.eventReport);
router.post("/import", idempotency, imp.importData);
router.get("/auditlogs", audit.getAuditLogs);
module.exports = router;