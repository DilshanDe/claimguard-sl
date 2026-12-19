const RibaStage = require("../models/RibaStage");
const Clause = require("../models/Clause");
const Check = require("../models/Check");
const CaseStudy = require("../models/CaseStudy");
const asyncHandler = require("../utils/asyncHandler");

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const getStages = asyncHandler(async (req, res) => {
  const stages = await RibaStage.find().sort({ stageNo: 1 });
  res.json({ success: true, count: stages.length, data: stages });
});

// "1.10" must come after "1.9", so sort numerically by each part
const clauseKey = (no) => String(no).split(".").map((n) => Number(n) || 0);
const compareClauses = (a, b) => {
  const x = clauseKey(a.clauseNo);
  const y = clauseKey(b.clauseNo);
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
};

const getClauses = asyncHandler(async (req, res) => {
  const clauses = (await Clause.find()).sort(compareClauses);
  res.json({ success: true, count: clauses.length, data: clauses });
});

const getClause = asyncHandler(async (req, res) => {
  const clause = await Clause.findOne({ clauseNo: req.params.clauseNo });
  if (!clause) {
    res.status(404);
    throw new Error(`Clause ${req.params.clauseNo} not found`);
  }
  const caseStudies = await CaseStudy.find({ clauses: clause.clauseNo });
  res.json({ success: true, data: clause, caseStudies });
});

const getChecks = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.stage !== undefined) filter.ribaStage = Number(req.query.stage);
  if (req.query.claimType) filter.claimType = new RegExp(escapeRegex(req.query.claimType), "i");
  if (req.query.clause) filter.clauses = req.query.clause;

  const checks = await Check.find(filter)
    .sort({ ribaStage: 1, order: 1 })
    .populate("caseStudies", "project country claimType clauses");

  res.json({ success: true, count: checks.length, data: checks });
});

const getCaseStudies = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.stage !== undefined) filter.ribaStage = Number(req.query.stage);
  if (req.query.clause) filter.clauses = req.query.clause;
  if (req.query.country) filter.country = req.query.country;
  if (req.query.claimType) filter.claimType = new RegExp(escapeRegex(req.query.claimType), "i");
  if (req.query.q) {
    const rx = new RegExp(escapeRegex(req.query.q), "i");
    filter.$or = [{ project: rx }, { claimType: rx }, { summary: rx }];
  }

  const items = await CaseStudy.find(filter).sort({ ribaStage: 1, project: 1 });
  res.json({ success: true, count: items.length, data: items });
});

// PATCH /api/clauses/:clauseNo  (engineer/admin) - fill titles / time-bars from SBD 02
const updateClause = asyncHandler(async (req, res) => {
  const clause = await Clause.findOne({ clauseNo: req.params.clauseNo });
  if (!clause) {
    res.status(404);
    throw new Error(`Clause ${req.params.clauseNo} not found`);
  }

  ["title", "summary", "category"].forEach((k) => {
    if (req.body[k] !== undefined) clause[k] = req.body[k];
  });
  if (req.body.timeBarDays !== undefined) {
    const v = req.body.timeBarDays;
    clause.timeBarDays = v === null || v === "" ? null : Number(v);
    if (clause.timeBarDays !== null && (!Number.isFinite(clause.timeBarDays) || clause.timeBarDays < 1)) {
      res.status(400);
      throw new Error("timeBarDays must be a positive number or empty");
    }
  }
  await clause.save();
  res.json({ success: true, data: clause });
});

// POST /api/case-studies  (engineer/admin)
const createCaseStudy = asyncHandler(async (req, res) => {
  const { project, country, claimType, ribaStage, summary, outcome, source } = req.body;
  if (!project || !claimType || ribaStage === undefined || ribaStage === "") {
    res.status(400);
    throw new Error("project, claimType and ribaStage are required");
  }
  const clauses = Array.isArray(req.body.clauses)
    ? req.body.clauses
    : String(req.body.clauses || "")
        .split(",")
        .map((c) => c.trim())
        .filter(Boolean);

  const item = await CaseStudy.create({
    project,
    country: country || "Sri Lanka",
    claimType,
    ribaStage: Number(ribaStage),
    clauses,
    summary,
    outcome,
    source: source || `Added by ${req.user.name}`,
  });
  res.status(201).json({ success: true, data: item });
});

module.exports = {
  getStages,
  getClauses,
  getClause,
  updateClause,
  getChecks,
  getCaseStudies,
  createCaseStudy,
};
