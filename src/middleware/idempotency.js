const IdempotencyKey = require("../models/IdempotencyKey");
const AppError = require("../utils/AppError");

module.exports = async (req, res, next) => {
  const key = req.get("Idempotency-Key");
  if (!key) return next();

  try {
    await IdempotencyKey.create({ key, path: req.originalUrl, state: "processing" });
  } catch (err) {
    if (err.code === 11000) {
      const saved = await IdempotencyKey.findOne({ key });
      if (saved && saved.state === "done") {
        return res.status(saved.statusCode).json(saved.response);
      }
      return next(new AppError(409, "DUPLICATE", "A request with this Idempotency-Key is still being processed"));
    }
    return next(err);
  }

  const originalJson = res.json.bind(res);
  res.json = (body) => {
    IdempotencyKey.updateOne(
      { key },
      { state: "done", statusCode: res.statusCode, response: body }
    ).catch((e) => console.error(e.message));
    return originalJson(body);
  };
  next();
};