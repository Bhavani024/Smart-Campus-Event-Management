require("dotenv").config();
const mongoose = require("mongoose");
const Registration = require("../src/models/Registration");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const query = { eventId: "E101", status: "Confirmed" };

  const show = (label, e) => {
    const s = e.executionStats;
    console.log(`\n${label}`);
    console.log("winningPlan   :", JSON.stringify(e.queryPlanner.winningPlan));
    console.log("docsExamined  :", s.totalDocsExamined);
    console.log("keysExamined  :", s.totalKeysExamined);
    console.log("timeMillis    :", s.executionTimeMillis);
  };

  // WITHOUT the query index: force a collection scan
  show("WITHOUT index (COLLSCAN)", await Registration.find(query).hint({ $natural: 1 }).explain("executionStats"));
  // WITH the query index { eventId: 1, status: 1 }
  show("WITH index (IXSCAN)", await Registration.find(query).explain("executionStats"));

  await mongoose.disconnect();
})();