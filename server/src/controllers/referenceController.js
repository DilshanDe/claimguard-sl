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

const getClauses = asyncHandler(async (req, res) => {
  const clauses = await Clause.find().sort({ clauseNo: 1 });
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

module.exports = { getStages, getClauses, getClause, getChecks, getCaseStudies };
