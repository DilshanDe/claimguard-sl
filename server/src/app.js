const path = require("path");
const express = require("express");
const cors = require("cors");
const morgan = require("morgan");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const { protect } = require("./middleware/auth");
const { overview } = require("./controllers/statsController");
const { UPLOAD_DIR } = require("./utils/storage");

const app = express();

// CLIENT_URL can hold several origins separated by commas
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, cb) => {
      if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV !== "production" && process.env.NODE_ENV !== "test") {
  app.use(morgan("dev"));
}

// Locally stored claim documents (used when Cloudinary is not configured)
app.use("/uploads", express.static(UPLOAD_DIR));

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    service: "ClaimGuard SL API",
    time: new Date().toISOString(),
  });
});

app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/jobs", require("./routes/jobRoutes"));
app.use("/api/projects", require("./routes/projectRoutes"));
app.use("/api/claims", require("./routes/claimRoutes"));
app.use("/api/notifications", require("./routes/notificationRoutes"));
app.get("/api/stats/overview", protect, overview);
app.use("/api", require("./routes/referenceRoutes"));

// Serve the built React app when it sits next to the server (single-host deploy)
const clientDist = path.join(__dirname, "..", "..", "client", "dist");
if (process.env.SERVE_CLIENT === "true") {
  app.use(express.static(clientDist));
  app.get(/^\/(?!api|uploads).*/, (req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
