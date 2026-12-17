const AppError = require("../utils/AppError");
const { logError } = require("../utils/logger");

exports.notFound = (req, res, next) => {
  next(new AppError(404, "NOT_FOUND", `Route ${req.originalUrl} not found`));
};

exports.errorHandler = (err, req, res, next) => {
  let status = 500;
  let code = "SERVER_ERROR";
  let message = "Something went wrong on the server";

  if (err instanceof AppError) {
    ({ status, code, message } = err);
  } else if (err.name === "ValidationError") {
    status = 400;
    code = "VALIDATION_ERROR";
    message = Object.values(err.errors).map((e) => e.message).join(", ");
  } else if (err.name === "CastError") {
    status = 400;
    code = "VALIDATION_ERROR";
    message = `Invalid value for ${err.path}`;
  } else if (err.code === 11000) {
    status = 409;
    code = "DUPLICATE";
    message = "Duplicate record";
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "Invalid JSON body";
  }

  logError(err, req);
  res.status(status).json({ success: false, error: { code, message } });
};