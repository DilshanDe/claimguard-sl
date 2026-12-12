const ActionPlan = require("../models/ActionPlan");
const Check = require("../models/Check");
const RibaStage = require("../models/RibaStage");
const asyncHandler = require("../utils/asyncHandler");
const { loadProject } = require("../utils/projectAccess");

const EDIT_ROLES = ["engineer", "admin"];

const parseStage = (req, res) => {
  const stage = Number(req.params.stage);
  if (!Number.isInteger(stage) || stage < 0 || stage > 7) {
    res.status(400);
    throw new Error("Stage must be an integer between 0 and 7");
  }
  return stage;
};

const getOrCreatePlan = async (projectId, stage, userId) => {
  let plan = await ActionPlan.findOne({ project: projectId, ribaStage: stage });
  if (!plan) {
    plan = await ActionPlan.create({
      project: projectId,
      ribaStage: stage,
      items: [],
      createdBy: userId,
    });
  }
  return plan;
};

const populatePlan = (query) =>
  query
    .populate("items.check", "code claimType description clauses ribaStage")
    .populate("skippedChecks", "code claimType");

// Progress = checks that have at least one activity or were marked N/A
const progressOf = (plan, totalChecks) => {
  const handled = new Set([
    ...plan.items.filter((i) => i.check).map((i) => (i.check._id || i.check).toString()),
    ...plan.skippedChecks.filter(Boolean).map((c) => (c._id || c).toString()),
  ]);
  return {
    handledChecks: handled.size,
    totalChecks,
    percent: totalChecks ? Math.round((handled.size / totalChecks) * 100) : 0,
  };
};

// GET /api/projects/:id/plans  -> summary for all 8 stages
const listPlans = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res);

  const [plans, stages, checkCounts] = await Promise.all([
    ActionPlan.find({ project: project._id }),
    RibaStage.find().sort({ stageNo: 1 }),
    Check.aggregate([{ $group: { _id: "$ribaStage", total: { $sum: 1 } } }]),
  ]);

  const totals = Object.fromEntries(checkCounts.map((c) => [c._id, c.total]));
  const planByStage = Object.fromEntries(plans.map((p) => [p.ribaStage, p]));

  const data = stages.map((s) => {
    const plan = planByStage[s.stageNo];
    const total = totals[s.stageNo] || 0;
    return {
      stageNo: s.stageNo,
      name: s.name,
      phase: s.phase,
      planId: plan ? plan._id : null,
      items: plan ? plan.items.length : 0,
      completed: plan ? plan.completed : false,
      completedAt: plan ? plan.completedAt : null,
      ...(plan ? progressOf(plan, total) : { handledChecks: 0, totalChecks: total, percent: 0 }),
    };
  });

  res.json({ success: true, currentStage: project.currentRibaStage, data });
});

// GET /api/projects/:id/plans/:stage
const getPlan = asyncHandler(async (req, res) => {
  const { project, role } = await loadProject(req.params.id, req, res);
  const stage = parseStage(req, res);

  // Only editors create an empty plan; others just see what exists
  let plan = await populatePlan(ActionPlan.findOne({ project: project._id, ribaStage: stage }));
  if (!plan && EDIT_ROLES.includes(role)) {
    await getOrCreatePlan(project._id, stage, req.user._id);
    plan = await populatePlan(ActionPlan.findOne({ project: project._id, ribaStage: stage }));
  }

  const checks = await Check.find({ ribaStage: stage })
    .sort({ order: 1 })
    .populate("caseStudies", "project country claimType clauses");

  res.json({
    success: true,
    data: plan,
    checks,
    progress: plan ? progressOf(plan, checks.length) : { handledChecks: 0, totalChecks: checks.length, percent: 0 },
  });
});

// POST /api/projects/:id/plans/:stage/items  { check, activity, owner, dueDate, priority }
const addItem = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, EDIT_ROLES);
  const stage = parseStage(req, res);
  const { check, activity, owner, dueDate, priority } = req.body;

  if (!check || !activity || !activity.trim()) {
    res.status(400);
    throw new Error("check and activity are required");
  }

  const checkDoc = await Check.findById(check);
  if (!checkDoc) {
    res.status(404);
    throw new Error("Check not found");
  }
  if (checkDoc.ribaStage !== stage) {
    res.status(400);
    throw new Error(`Check ${checkDoc.code} belongs to stage ${checkDoc.ribaStage}`);
  }

  const plan = await getOrCreatePlan(project._id, stage, req.user._id);
  if (plan.completed) {
    res.status(400);
    throw new Error("This stage plan is completed. Reopen it to add activities.");
  }

  plan.items.push({ check, activity: activity.trim(), owner, dueDate: dueDate || undefined, priority });
  // Adding an activity means the check is no longer "not applicable"
  plan.skippedChecks = plan.skippedChecks.filter((c) => c && c.toString() !== check.toString());
  await plan.save();

  const fresh = await populatePlan(ActionPlan.findById(plan._id));
  res.status(201).json({ success: true, data: fresh });
});

// PATCH /api/projects/:id/plans/:stage/items/:itemId
const updateItem = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, EDIT_ROLES);
  const stage = parseStage(req, res);

  const plan = await ActionPlan.findOne({ project: project._id, ribaStage: stage });
  const item = plan && plan.items.id(req.params.itemId);
  if (!item) {
    res.status(404);
    throw new Error("Activity not found");
  }

  ["activity", "owner", "dueDate", "priority", "status"].forEach((k) => {
    if (req.body[k] !== undefined) item[k] = req.body[k] === "" ? undefined : req.body[k];
  });
  await plan.save();

  const fresh = await populatePlan(ActionPlan.findById(plan._id));
  res.json({ success: true, data: fresh });
});

// DELETE /api/projects/:id/plans/:stage/items/:itemId
const deleteItem = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, EDIT_ROLES);
  const stage = parseStage(req, res);

  const plan = await ActionPlan.findOne({ project: project._id, ribaStage: stage });
  const item = plan && plan.items.id(req.params.itemId);
  if (!item) {
    res.status(404);
    throw new Error("Activity not found");
  }
  item.deleteOne();
  await plan.save();

  const fresh = await populatePlan(ActionPlan.findById(plan._id));
  res.json({ success: true, data: fresh });
});

// POST /api/projects/:id/plans/:stage/skip  { check, skip: true|false }
const toggleSkip = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, EDIT_ROLES);
  const stage = parseStage(req, res);
  const { check, skip = true } = req.body;

  const checkDoc = await Check.findById(check);
  if (!checkDoc || checkDoc.ribaStage !== stage) {
    res.status(404);
    throw new Error("Check not found in this stage");
  }

  const plan = await getOrCreatePlan(project._id, stage, req.user._id);
  const others = plan.skippedChecks.filter((c) => c && c.toString() !== check.toString());
  plan.skippedChecks = skip ? [...others, checkDoc._id] : others;
  await plan.save();

  const fresh = await populatePlan(ActionPlan.findById(plan._id));
  res.json({ success: true, data: fresh });
});

// POST /api/projects/:id/plans/:stage/complete
const completePlan = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, EDIT_ROLES);
  const stage = parseStage(req, res);
  const plan = await getOrCreatePlan(project._id, stage, req.user._id);

  if (plan.items.length === 0) {
    res.status(400);
    throw new Error("Add at least one activity before completing the stage plan");
  }

  plan.completed = true;
  plan.completedAt = new Date();
  await plan.save();

  const fresh = await populatePlan(ActionPlan.findById(plan._id));
  res.json({ success: true, data: fresh });
});

// POST /api/projects/:id/plans/:stage/reopen
const reopenPlan = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, EDIT_ROLES);
  const stage = parseStage(req, res);
  const plan = await ActionPlan.findOne({ project: project._id, ribaStage: stage });
  if (!plan) {
    res.status(404);
    throw new Error("Plan not found");
  }
  plan.completed = false;
  plan.completedAt = undefined;
  await plan.save();

  const fresh = await populatePlan(ActionPlan.findById(plan._id));
  res.json({ success: true, data: fresh });
});

// GET /api/projects/:id/master-plan
const getMasterPlan = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res);

  const [plans, stages] = await Promise.all([
    populatePlan(ActionPlan.find({ project: project._id }).sort({ ribaStage: 1 })),
    RibaStage.find().sort({ stageNo: 1 }),
  ]);
  const stageMap = Object.fromEntries(stages.map((s) => [s.stageNo, s]));

  const sections = plans
    .filter((p) => p.items.length > 0)
    .map((p) => ({
      stageNo: p.ribaStage,
      stageName: stageMap[p.ribaStage] ? stageMap[p.ribaStage].name : `Stage ${p.ribaStage}`,
      completed: p.completed,
      completedAt: p.completedAt,
      items: p.items.map((i) => ({
        _id: i._id,
        checkCode: i.check ? i.check.code : "",
        claimType: i.check ? i.check.claimType : "",
        clauses: i.check ? i.check.clauses : [],
        activity: i.activity,
        owner: i.owner,
        dueDate: i.dueDate,
        priority: i.priority,
        status: i.status,
      })),
    }));

  const allItems = sections.flatMap((s) => s.items);
  const summary = {
    stagesWithPlans: sections.length,
    stagesCompleted: sections.filter((s) => s.completed).length,
    totalActivities: allItems.length,
    done: allItems.filter((i) => i.status === "Done").length,
    inProgress: allItems.filter((i) => i.status === "In progress").length,
    highPriority: allItems.filter((i) => i.priority === "High").length,
  };

  res.json({
    success: true,
    project: {
      _id: project._id,
      name: project.name,
      location: project.location,
      contractType: project.contractType,
      currentRibaStage: project.currentRibaStage,
      engineer: project.engineer,
    },
    summary,
    sections,
    generatedAt: new Date(),
  });
});

module.exports = {
  listPlans,
  getPlan,
  addItem,
  updateItem,
  deleteItem,
  toggleSkip,
  completePlan,
  reopenPlan,
  getMasterPlan,
};
