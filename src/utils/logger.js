const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "../../logs");
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

exports.logError = (err, req) => {
  const line = `${new Date().toISOString()} ${req.method} ${req.originalUrl} -> ${err.message}\n`;
  console.error(line.trim());
  fs.appendFile(path.join(dir, "error.log"), line, () => {});
};

exports.logRequest = (req, res, next) => {
  console.log(`${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
  next();
};