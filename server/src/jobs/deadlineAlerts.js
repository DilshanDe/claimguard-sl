const cron = require("node-cron");
const Claim = require("../models/Claim");
const Notification = require("../models/Notification");
const { notify } = require("../utils/notify");
const { daysLeft } = require("../utils/timeBar");
const { idOf } = require("../utils/projectAccess");

// Days before the notice deadline when a reminder goes out
const ALERT_DAYS = [7, 3, 1, 0];

const levelFor = (left) => (left <= 1 ? "danger" : left <= 3 ? "warning" : "info");

/**
 * Sends time-bar reminders and marks overdue "Notice Pending" claims as "Time-barred".
 * Safe to run many times a day: each alert is sent once per user (alertKey).
 */
const runDeadlineCheck = async (now = new Date()) => {
  const claims = await Claim.find({
    status: "Notice Pending",
    noticeDeadline: { $ne: null },
  })
    .populate("project", "name engineer")
    .populate("engineer", "name email")
    .populate("createdBy", "name email");

  const summary = { checked: claims.length, reminders: 0, timeBarred: 0 };

  for (const claim of claims) {
    const left = daysLeft(claim.noticeDeadline, now);
    const projectName = claim.project ? claim.project.name : "project";

    // Engineer + whoever logged the claim (often the contractor)
    const recipients = [claim.engineer, claim.createdBy]
      .filter(Boolean)
      .filter((u, i, arr) => arr.findIndex((x) => idOf(x) === idOf(u)) === i);

    if (left < 0) {
      claim.history.push({
        from: claim.status,
        to: "Time-barred",
        note: "Notice deadline passed (automatic)",
      });
      claim.status = "Time-barred";
      await claim.save();
      summary.timeBarred += 1;

      for (const user of recipients) {
        const alertKey = `${claim._id}:time-barred`;
        if (await Notification.exists({ user: user._id, alertKey })) continue;
        await notify({
          user,
          claim: claim._id,
          project: claim.project && claim.project._id,
          alertKey,
          level: "danger",
          email: true,
          title: `Time-barred: ${claim.title}`,
          message: `The notice deadline for "${claim.title}" on ${projectName} passed on ${claim.noticeDeadline.toDateString()}. Clauses: ${claim.clauses.join(", ") || "-"}.`,
        });
      }
      continue;
    }

    if (!ALERT_DAYS.includes(left)) continue;

    for (const user of recipients) {
      const alertKey = `${claim._id}:${left}`;
      if (await Notification.exists({ user: user._id, alertKey })) continue;
      await notify({
        user,
        claim: claim._id,
        project: claim.project && claim.project._id,
        alertKey,
        level: levelFor(left),
        email: true,
        title: left === 0 ? `Notice due today: ${claim.title}` : `${left} day(s) left: ${claim.title}`,
        message: `Project: ${projectName}\nClauses: ${claim.clauses.join(", ") || "-"}\nNotice deadline: ${claim.noticeDeadline.toDateString()}`,
      });
      summary.reminders += 1;
    }
  }

  return summary;
};

/** Starts the daily job (08:00 Sri Lanka time by default) */
const startDeadlineAlerts = () => {
  if (process.env.DISABLE_CRON === "true") {
    console.log("[cron] deadline alerts disabled");
    return null;
  }
  const expr = process.env.DEADLINE_CRON || "0 8 * * *";
  const task = cron.schedule(
    expr,
    async () => {
      try {
        const s = await runDeadlineCheck();
        console.log(`[cron] deadline check: ${JSON.stringify(s)}`);
      } catch (err) {
        console.error("[cron] deadline check failed:", err.message);
      }
    },
    { timezone: process.env.TZ_NAME || "Asia/Colombo" }
  );
  console.log(`[cron] deadline alerts scheduled (${expr})`);
  return task;
};

module.exports = { runDeadlineCheck, startDeadlineAlerts, ALERT_DAYS };
