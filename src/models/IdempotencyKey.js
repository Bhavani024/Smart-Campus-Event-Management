const mongoose = require("mongoose");

const keySchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    path: String,
    state: { type: String, enum: ["processing", "done"], default: "processing" },
    statusCode: Number,
    response: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true }
);

keySchema.index({ key: 1 }, { unique: true });

module.exports = mongoose.model("IdempotencyKey", keySchema, "idempotencykeys");