const Claim = require("../models/Claim");
const Check = require("../models/Check");
const ActionPlan = require("../models/ActionPlan");
const Project = require("../models/Project");
const asyncHandler = require("../utils/asyncHandler");
const { loadProject, projectFilterFor } = require("../utils/projectAccess");
const { daysLeft } = require("../utils/timeBar");
const { OPEN_STATUSES } = require("./projectController");

/**
 * Claim potentiality per RIBA stage from the IRC 2026 paper (Table 2, % column),
 * with the three Stage 4 rows and two Stage 5 rows added together.
 * Stage 6/7 is one row in the paper (2%), shown here on Stage 6.
 */
const PAPER_BASELINE = [2, 6, 3, 2, 25, 60, 2, 0];

const UPCOMING_DAYS = 30;

const round = (n, d = 1) => Math.round(n * 10 ** d) / 10 ** d;

/** Checks handled (has an activity or marked N/A) per stage for one project */
const handledChecksByStage = (plans) => {
  const map = {};
  plans.forEach((p) => {
    const ids = new Set([
      ...p.items.filter((i) => i.check).map((i) => i.check.toString()),
      ...p.skippedChecks.filter(Boolean).map((c) => c.toString()),
    ]);
    map[p.ribaStage] = ids;
  });
  return map;
};

// GET /api/projects/:id/stats
const projectStats = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res);

  const [claims, plans, checks] = await Promise.all([
    Claim.find({ project: project._id }).select(
      "title claimType status ribaStage clauses eotDays costAmount noticeDeadline determination"
    ),
    ActionPlan.find({ project: project._id }),
    Check.find().select("code ribaStage claimType description clauses order").sort({ ribaStage: 1, order: 1 }),
  ]);

  // Claims per stage + share
  const byStage = Array.from({ length: 8 }, (_, stage) => ({
    stage,
    claims: claims.filter((c) => c.ribaStage === stage).length,
  }));
  const total = claims.length;
  byStage.forEach((s) => {
    s.percent = total ? round((s.claims / total) * 100) : 0;
    s.paperBaseline = PAPER_BASELINE[s.stage];
  });

  const preContract = byStage.filter((s) => s.stage <= 4).reduce((a, s) => a + s.claims, 0);
  const postContract = total - preContract;

  // Status counts
  const byStatus = {};
  claims.forEach((c) => {
    byStatus[c.status] = (byStatus[c.status] || 0) + 1;
  });

  // Top clauses
  const clauseCount = {};
  claims.forEach((c) => c.clauses.forEach((cl) => (clauseCount[cl] = (clauseCount[cl] || 0) + 1)));
  const topClauses = Object.entries(clauseCount)
    .map(([clauseNo, count]) => ({ clauseNo, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  // Money and time
  const openClaims = claims.filter((c) => OPEN_STATUSES.includes(c.status));
  const sum = (arr, fn) => arr.reduce((a, c) => a + (fn(c) || 0), 0);

  // Upcoming notice deadlines (Notice Pending only)
  const upcoming = claims
    .filter((c) => c.status === "Notice Pending" && c.noticeDeadline)
    .map((c) => ({
      _id: c._id,
      title: c.title,
      claimType: c.claimType,
      clauses: c.clauses,
      noticeDeadline: c.noticeDeadline,
      daysLeft: daysLeft(c.noticeDeadline),
    }))
    .filter((c) => c.daysLeft <= UPCOMING_DAYS)
    .sort((a, b) => a.daysLeft - b.daysLeft);

  // Checklist progress: all stages up to and including the current one
  const handled = handledChecksByStage(plans);
  const relevant = checks.filter((c) => c.ribaStage <= project.currentRibaStage);
  const doneCount = relevant.filter((c) => handled[c.ribaStage] && handled[c.ribaStage].has(c._id.toString())).length;

  // Next check = first unhandled check in the current stage
  const currentHandled = handled[project.currentRibaStage] || new Set();
  const nextCheck =
    checks.find((c) => c.ribaStage === project.currentRibaStage && !currentHandled.has(c._id.toString())) || null;

  res.json({
    success: true,
    data: {
      currentRibaStage: project.currentRibaStage,
      totals: {
        claims: total,
        openClaims: openClaims.length,
        eotRequested: sum(claims, (c) => c.eotDays),
        eotGranted: sum(claims, (c) => c.determination && c.determination.eotGranted),
        costClaimed: sum(claims, (c) => c.costAmount),
        costGranted: sum(claims, (c) => c.determination && c.determination.costGranted),
      },
      checks: {
        done: doneCount,
        total: relevant.length,
        percent: relevant.length ? Math.round((doneCount / relevant.length) * 100) : 0,
      },
      byStage,
      split: {
        preContract,
        postContract,
        prePercent: total ? round((preContract / total) * 100) : 0,
        postPercent: total ? round((postContract / total) * 100) : 0,
        paperPrePercent: 38,
        paperPostPercent: 62,
      },
      byStatus,
      topClauses,
      upcomingDeadlines: upcoming,
      nextCheck,
    },
  });
});

// GET /api/stats/overview  (all projects of the user)
const overview = asyncHandler(async (req, res) => {
  const projects = await Project.find(projectFilterFor(req.user)).select("name currentRibaStage status");
  const ids = projects.map((p) => p._id);
  const nameOf = Object.fromEntries(projects.map((p) => [p._id.toString(), p.name]));

  const claims = await Claim.find({ project: { $in: ids } }).select(
    "title project status ribaStage eotDays costAmount noticeDeadline"
  );

  const byStatus = {};
  claims.forEach((c) => (byStatus[c.status] = (byStatus[c.status] || 0) + 1));

  const byStage = Array.from({ length: 8 }, (_, stage) => ({
    stage,
    claims: claims.filter((c) => c.ribaStage === stage).length,
    paperBaseline: PAPER_BASELINE[stage],
  }));

  const upcomingDeadlines = claims
    .filter((c) => c.status === "Notice Pending" && c.noticeDeadline)
    .map((c) => ({
      _id: c._id,
      title: c.title,
      project: c.project,
      projectName: nameOf[c.project.toString()],
      noticeDeadline: c.noticeDeadline,
      daysLeft: daysLeft(c.noticeDeadline),
    }))
    .filter((c) => c.daysLeft <= UPCOMING_DAYS)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 10);

  res.json({
    success: true,
    data: {
      projects: projects.length,
      activeProjects: projects.filter((p) => p.status === "Active").length,
      claims: claims.length,
      openClaims: claims.filter((c) => OPEN_STATUSES.includes(c.status)).length,
      eotRequested: claims.reduce((a, c) => a + (c.eotDays || 0), 0),
      costClaimed: claims.reduce((a, c) => a + (c.costAmount || 0), 0),
      byStatus,
      byStage,
      upcomingDeadlines,
    },
  });
});

module.exports = { projectStats, overview, PAPER_BASELINE };
