const express = require("express");
const cors = require("cors");
const path = require("path");
const routes = require("./routes");
const { logRequest } = require("./utils/logger");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.use(cors());
app.use(express.json());
app.use(logRequest);
app.use(express.static(path.join(__dirname, "../public")));
app.use("/api/v1", routes);
app.use("/api/v1", notFound);
app.use(errorHandler);

module.exports = app;