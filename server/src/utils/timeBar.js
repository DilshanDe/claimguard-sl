const Clause = require("../models/Clause");

const DAY_MS = 24 * 60 * 60 * 1000;

const defaultTimeBarDays = () => {
  const n = Number(process.env.DEFAULT_TIME_BAR_DAYS);
  return Number.isFinite(n) && n > 0 ? n : 28;
};

/** Midnight (server local time) for a date */
const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

/**
 * Notice deadline = eventDate + the SHORTEST time-bar among the claim's clauses.
 * Falls back to DEFAULT_TIME_BAR_DAYS (28) when no clause has a time-bar set.
 */
const computeNoticeDeadline = async (eventDate, clauseNos = []) => {
  if (!eventDate) return null;

  let days = null;
  if (clauseNos.length) {
    const clauses = await Clause.find({
      clauseNo: { $in: clauseNos },
      timeBarDays: { $ne: null },
    }).select("timeBarDays");
    const values = clauses.map((c) => c.timeBarDays).filter((v) => v > 0);
    if (values.length) days = Math.min(...values);
  }
  if (days === null) days = defaultTimeBarDays();

  return new Date(startOfDay(eventDate).getTime() + days * DAY_MS);
};

/** Whole days from today until the deadline (negative = passed) */
const daysLeft = (deadline, now = new Date()) => {
  if (!deadline) return null;
  return Math.round((startOfDay(deadline) - startOfDay(now)) / DAY_MS);
};

module.exports = { computeNoticeDeadline, daysLeft, startOfDay, defaultTimeBarDays, DAY_MS };
