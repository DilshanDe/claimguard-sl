const Project = require("../models/Project");
const User = require("../models/User");
const Claim = require("../models/Claim");
const ActionPlan = require("../models/ActionPlan");
const Notification = require("../models/Notification");
const asyncHandler = require("../utils/asyncHandler");
const { loadProject, projectFilterFor, idOf } = require("../utils/projectAccess");

const OPEN_STATUSES = [
  "Notice Pending",
  "Notice Submitted",
  "Particulars Submitted",
  "Under Determination",
  "Disputed",
];

const EDITABLE_FIELDS = [
  "name",
  "description",
  "projectType",
  "contractType",
  "location",
  "contractSum",
  "startDate",
  "timeForCompletion",
  "currentRibaStage",
  "status",
];

const pick = (obj, keys) =>
  keys.reduce((acc, k) => {
    if (obj[k] !== undefined) acc[k] = obj[k];
    return acc;
  }, {});

// GET /api/projects
const listProjects = asyncHandler(async (req, res) => {
  const projects = await Project.find(projectFilterFor(req.user))
    .populate("engineer", "name email")
    .sort({ updatedAt: -1 })
    .lean();

  const ids = projects.map((p) => p._id);
  const counts = await Claim.aggregate([
    { $match: { project: { $in: ids }, status: { $in: OPEN_STATUSES } } },
    { $group: { _id: "$project", open: { $sum: 1 } } },
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [c._id.toString(), c.open]));

  res.json({
    success: true,
    count: projects.length,
    data: projects.map((p) => ({ ...p, openClaims: countMap[p._id.toString()] || 0 })),
  });
});

// POST /api/projects  (engineer / admin)
const createProject = asyncHandler(async (req, res) => {
  if (!req.body.name || !req.body.name.trim()) {
    res.status(400);
    throw new Error("Project name is required");
  }

  const project = await Project.create({
    ...pick(req.body, EDITABLE_FIELDS),
    engineer: req.user._id,
    members: [],
  });

  res.status(201).json({ success: true, data: project });
});

// GET /api/projects/:id
const getProject = asyncHandler(async (req, res) => {
  const { project, role } = await loadProject(req.params.id, req, res);
  res.json({ success: true, data: project, myRole: role });
});

// PATCH /api/projects/:id  (engineer / admin)
const updateProject = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, ["engineer", "admin"]);
  Object.assign(project, pick(req.body, EDITABLE_FIELDS));
  await project.save();
  res.json({ success: true, data: project });
});

// PATCH /api/projects/:id/stage  { stage }
const updateStage = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, ["engineer", "admin"]);
  const stage = Number(req.body.stage);
  if (!Number.isInteger(stage) || stage < 0 || stage > 7) {
    res.status(400);
    throw new Error("Stage must be an integer between 0 and 7");
  }
  project.currentRibaStage = stage;
  await project.save();
  res.json({ success: true, data: project });
});

// DELETE /api/projects/:id  (engineer / admin)
const deleteProject = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, ["engineer", "admin"]);
  const claims = await Claim.find({ project: project._id }).select("_id");
  await Promise.all([
    ActionPlan.deleteMany({ project: project._id }),
    Notification.deleteMany({
      $or: [{ project: project._id }, { claim: { $in: claims.map((c) => c._id) } }],
    }),
    Claim.deleteMany({ project: project._id }),
  ]);
  await project.deleteOne();
  res.json({ success: true, message: "Project deleted" });
});

// POST /api/projects/:id/members  { email, role }
const addMember = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, ["engineer", "admin"]);
  const { email, role } = req.body;

  if (!["employer", "contractor", "engineer"].includes(role)) {
    res.status(400);
    throw new Error("Role must be employer, contractor or engineer");
  }

  const user = await User.findOne({ email: (email || "").toLowerCase().trim() });
  if (!user) {
    res.status(404);
    throw new Error("No registered user with that email. Ask them to register first.");
  }

  if (idOf(project.engineer) === user._id.toString()) {
    res.status(400);
    throw new Error("This user is already the project Engineer");
  }

  const existing = project.members.find((m) => idOf(m.user) === user._id.toString());
  if (existing) {
    existing.role = role;
  } else {
    project.members.push({ user: user._id, role });
  }
  await project.save();

  const fresh = await Project.findById(project._id)
    .populate("engineer", "name email role organization")
    .populate("members.user", "name email role organization");

  res.status(201).json({ success: true, data: fresh });
});

// DELETE /api/projects/:id/members/:userId
const removeMember = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, ["engineer", "admin"]);
  project.members = project.members.filter(
    (m) => m.user && idOf(m.user) !== req.params.userId
  );
  await project.save();
  res.json({ success: true, data: project });
});

module.exports = {
  listProjects,
  createProject,
  getProject,
  updateProject,
  updateStage,
  deleteProject,
  addMember,
  removeMember,
  OPEN_STATUSES,
};
