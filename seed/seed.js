require("dotenv").config();
const mongoose = require("mongoose");
const Event = require("../src/models/Event");
const Student = require("../src/models/Student");
const Registration = require("../src/models/Registration");
const AuditLog = require("../src/models/AuditLog");
const IdempotencyKey = require("../src/models/IdempotencyKey");
const data = require("./sample-data.json");

// npm run seed        -> events + sample registrations
// npm run seed:clean  -> events only (register everyone from the form)
const eventsOnly = process.argv.includes("--events-only");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  for (const M of [Event, Student, Registration, AuditLog, IdempotencyKey]) {
    await M.deleteMany({});
    await M.syncIndexes();
  }

  const base = Date.now();
  const regs = eventsOnly
    ? []
    : data.registrations.map((r, i) => ({
        ...r,
        isActive: true,
        registeredAt: new Date(base + i * 1000),
      }));

  // confirmedCount is calculated from the data, not typed by hand
  const events = data.events.map((e) => ({
    ...e,
    confirmedCount: regs.filter((r) => r.eventId === e.eventId && r.status === "Confirmed").length,
  }));
  await Event.insertMany(events);

  const students = new Map();
  regs.forEach((r) =>
    students.set(r.studentId, {
      studentId: r.studentId, name: r.studentName, department: r.department, email: r.email,
    })
  );
  if (students.size) await Student.insertMany([...students.values()]);
  if (regs.length) await Registration.insertMany(regs);

  console.log(eventsOnly ? "Reset: events only" : "Reset: events + sample registrations");
  await mongoose.disconnect();
})();