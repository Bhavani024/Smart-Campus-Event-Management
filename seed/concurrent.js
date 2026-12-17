const base = "http://localhost:5000/api/v1";
const headers = { "Content-Type": "application/json" };

(async () => {
  const ev = await fetch(`${base}/events`, {
    method: "POST",
    headers,
    body: JSON.stringify({ eventId: "E199", name: "One Seat Test", seats: 1, startTime: "16:00", endTime: "17:00" }),
  });
  console.log("Create event:", ev.status);

  const calls = Array.from({ length: 10 }, (_, i) =>
    fetch(`${base}/registrations`, {
      method: "POST",
      headers: { ...headers, "Idempotency-Key": `test-${Date.now()}-${i}` },
      body: JSON.stringify({
        studentId: `90${i}`,
        studentName: `Student ${String.fromCharCode(65 + i)}`,
        department: "CSE",
        email: `s${i}@college.edu`,
        eventId: "E199",
      }),
    }).then((r) => r.json())
  );

  const results = await Promise.all(calls);
  const statuses = results.map((r) => (r.data ? r.data.status : r.error.code));
  console.log(statuses);
  console.log("Confirmed:", statuses.filter((s) => s === "Confirmed").length,
              "Waiting:", statuses.filter((s) => s === "Waiting").length);
})();