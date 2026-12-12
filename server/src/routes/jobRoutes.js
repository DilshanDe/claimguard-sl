const express = require("express");
const crypto = require("crypto");
const asyncHandler = require("../utils/asyncHandler");
const { protect } = require("../middleware/auth");
const { requireRole } = require("../middleware/role");
const { runDeadlineCheck } = require("../jobs/deadlineAlerts");

const router = express.Router();

const safeEqual = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/**
 * GET /api/jobs/check-deadlines
 * For an external scheduler (e.g. cron-job.org) when the host sleeps.
 * Send header "x-job-secret: <JOB_SECRET>".
 */
router.get(
  "/check-deadlines",
  asyncHandler(async (req, res) => {
    const secret = process.env.JOB_SECRET;
    if (!secret || !safeEqual(req.get("x-job-secret") || "", secret)) {
      res.status(401);
      throw new Error("Invalid job secret");
    }
    const summary = await runDeadlineCheck();
    res.json({ success: true, summary });
  })
);

// POST /api/jobs/check-deadlines/run  (admin/engineer, from the app for demos)
router.post(
  "/check-deadlines/run",
  protect,
  requireRole("engineer", "admin"),
  asyncHandler(async (req, res) => {
    const summary = await runDeadlineCheck();
    res.json({ success: true, summary });
  })
);

module.exports = router;
