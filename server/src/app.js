const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const { notFound, errorHandler } = require("./middleware/errorHandler");

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== "production") {
  app.use(morgan("dev"));
}

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    service: "ClaimGuard SL API",
    time: new Date().toISOString(),
  });
});

// Routes (Part B eke add karanawa)
// app.use("/api/auth", require("./routes/authRoutes"));

app.use(notFound);
app.use(errorHandler);

module.exports = app;