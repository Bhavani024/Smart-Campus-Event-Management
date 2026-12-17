const toMinutes = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

// Back-to-back events (one ends when the next starts) do NOT clash
exports.overlaps = (a, b) =>
  toMinutes(a.startTime) < toMinutes(b.endTime) &&
  toMinutes(b.startTime) < toMinutes(a.endTime);

exports.toMinutes = toMinutes;