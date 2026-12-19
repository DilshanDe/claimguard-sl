const Claim = require("../models/Claim");
const Project = require("../models/Project");
const asyncHandler = require("../utils/asyncHandler");
const { loadProject, projectRoleOf, idOf } = require("../utils/projectAccess");
const { computeNoticeDeadline, daysLeft } = require("../utils/timeBar");
const { notify } = require("../utils/notify");
const { uploadFile, deleteFile } = require("../utils/storage");

const STATUSES = Claim.STATUSES;

// Which status changes each project role may make
const CONTRACTOR_FLOW = {
  "Notice Pending": ["Notice Submitted"],
  "Notice Submitted": ["Particulars Submitted"],
};
const ENGINEER_FLOW = {
  "Notice Pending": ["Notice Submitted", "Time-barred"],
  "Notice Submitted": ["Particulars Submitted", "Under Determination"],
  "Particulars Submitted": ["Under Determination"],
  "Under Determination": ["Agreed", "Disputed"],
  Disputed: ["Under Determination", "Agreed"],
  "Time-barred": ["Notice Submitted"],
  Agreed: ["Disputed"],
};

const allowedNext = (role, current) => {
  if (role === "admin" || role === "engineer") return ENGINEER_FLOW[current] || [];
  if (role === "contractor") return CONTRACTOR_FLOW[current] || [];
  return [];
};

const withDaysLeft = (claim) => {
  const obj = claim.toObject ? claim.toObject() : claim;
  return { ...obj, daysLeft: daysLeft(obj.noticeDeadline) };
};

const populateClaim = (q) =>
  q
    .populate("project", "name engineer members currentRibaStage")
    .populate("createdBy", "name email role")
    .populate("engineer", "name email")
    .populate("history.by", "name role")
    .populate("documents.uploadedBy", "name")
    .populate("determination.determinedBy", "name");

/** Loads a claim and checks the user can access its project */
const loadClaim = async (req, res) => {
  const claim = await populateClaim(Claim.findById(req.params.id));
  if (!claim) {
    res.status(404);
    throw new Error("Claim not found");
  }
  const project = await Project.findById(claim.project._id);
  const role = projectRoleOf(project, req.user);
  if (!role) {
    res.status(403);
    throw new Error("You are not a member of this project");
  }
  return { claim, project, role };
};

/** Everyone on the project except the person who acted */
const projectAudience = (project, exceptUserId) => {
  const ids = [idOf(project.engineer), ...project.members.map((m) => idOf(m.user))].filter(Boolean);
  return [...new Set(ids)].filter((id) => id !== exceptUserId.toString());
};

const parseClauses = (v) => {
  if (!v) return [];
  if (Array.isArray(v)) return v.map(String).map((s) => s.trim()).filter(Boolean);
  return String(v)
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
};

// GET /api/projects/:id/claims?status=&type=&q=
const listClaims = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res);
  const filter = { project: project._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.type) filter.claimType = req.query.type;
  if (req.query.q) {
    const rx = new RegExp(req.query.q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.$or = [{ title: rx }, { description: rx }];
  }

  const claims = await Claim.find(filter)
    .populate("createdBy", "name role")
    .sort({ createdAt: -1 });

  res.json({ success: true, count: claims.length, data: claims.map(withDaysLeft) });
});

// POST /api/projects/:id/claims  (engineer, contractor, admin)
const createClaim = asyncHandler(async (req, res) => {
  const { project } = await loadProject(req.params.id, req, res, ["engineer", "contractor", "admin"]);
  const { title, claimType, description, eventDate, eotDays, costAmount, ribaStage } = req.body;
  const clauses = parseClauses(req.body.clauses);

  if (!title || !claimType || !eventDate) {
    res.status(400);
    throw new Error("title, claimType and eventDate are required");
  }
  if (Number.isNaN(new Date(eventDate).getTime())) {
    res.status(400);
    throw new Error("eventDate is not a valid date");
  }

  const noticeDeadline = await computeNoticeDeadline(eventDate, clauses);

  const claim = await Claim.create({
    project: project._id,
    title,
    claimType,
    description,
    eventDate,
    noticeDeadline,
    clauses,
    eotDays: Number(eotDays) || 0,
    costAmount: Number(costAmount) || 0,
    ribaStage: ribaStage !== undefined && ribaStage !== "" ? Number(ribaStage) : project.currentRibaStage,
    engineer: project.engineer._id,
    createdBy: req.user._id,
    history: [{ from: null, to: "Notice Pending", by: req.user._id, note: "Claim event logged" }],
  });

  const audience = projectAudience(project, req.user._id);
  await Promise.all(
    audience.map((user) =>
      notify({
        user,
        claim: claim._id,
        project: project._id,
        title: `New claim: ${title}`,
        message: `${req.user.name} logged a ${claimType} claim on ${project.name}. Notice deadline: ${noticeDeadline.toDateString()}.`,
        level: "info",
      })
    )
  );

  const fresh = await populateClaim(Claim.findById(claim._id));
  res.status(201).json({ success: true, data: withDaysLeft(fresh) });
});

// GET /api/claims/:id
const getClaim = asyncHandler(async (req, res) => {
  const { claim, role } = await loadClaim(req, res);
  res.json({
    success: true,
    data: withDaysLeft(claim),
    myRole: role,
    allowedNextStatuses: allowedNext(role, claim.status),
  });
});

// PATCH /api/claims/:id  (engineer/admin any time; creator while Notice Pending)
const updateClaim = asyncHandler(async (req, res) => {
  const { claim, role } = await loadClaim(req, res);
  const isCreator = idOf(claim.createdBy) === req.user._id.toString();
  const canEdit = ["engineer", "admin"].includes(role) || (isCreator && claim.status === "Notice Pending");
  if (!canEdit) {
    res.status(403);
    throw new Error("You cannot edit this claim");
  }

  ["title", "claimType", "description"].forEach((k) => {
    if (req.body[k] !== undefined) claim[k] = req.body[k];
  });
  if (req.body.eotDays !== undefined) claim.eotDays = Number(req.body.eotDays) || 0;
  if (req.body.costAmount !== undefined) claim.costAmount = Number(req.body.costAmount) || 0;
  if (req.body.ribaStage !== undefined) claim.ribaStage = Number(req.body.ribaStage);

  let recalc = false;
  if (req.body.eventDate !== undefined) {
    claim.eventDate = req.body.eventDate;
    recalc = true;
  }
  if (req.body.clauses !== undefined) {
    claim.clauses = parseClauses(req.body.clauses);
    recalc = true;
  }
  if (recalc) claim.noticeDeadline = await computeNoticeDeadline(claim.eventDate, claim.clauses);

  await claim.save();
  const fresh = await populateClaim(Claim.findById(claim._id));
  res.json({ success: true, data: withDaysLeft(fresh) });
});

// PATCH /api/claims/:id/status  { status, note }
const changeStatus = asyncHandler(async (req, res) => {
  const { claim, project, role } = await loadClaim(req, res);
  const { status, note } = req.body;

  if (!STATUSES.includes(status)) {
    res.status(400);
    throw new Error(`Invalid status. Use one of: ${STATUSES.join(", ")}`);
  }
  const allowed = allowedNext(role, claim.status);
  if (!allowed.includes(status)) {
    res.status(403);
    throw new Error(
      allowed.length
        ? `From "${claim.status}" you can move to: ${allowed.join(", ")}`
        : `You cannot change the status from "${claim.status}"`
    );
  }

  const from = claim.status;
  claim.status = status;
  claim.history.push({ from, to: status, by: req.user._id, note });
  await claim.save();

  const audience = projectAudience(project, req.user._id);
  await Promise.all(
    audience.map((user) =>
      notify({
        user,
        claim: claim._id,
        project: project._id,
        title: `Claim status: ${claim.title}`,
        message: `${req.user.name} moved the claim from "${from}" to "${status}".${note ? ` Note: ${note}` : ""}`,
        level: status === "Disputed" || status === "Time-barred" ? "warning" : "info",
      })
    )
  );

  const fresh = await populateClaim(Claim.findById(claim._id));
  res.json({
    success: true,
    data: withDaysLeft(fresh),
    allowedNextStatuses: allowedNext(role, fresh.status),
  });
});

// POST /api/claims/:id/determination  (engineer/admin) - Engineer's determination (Cl. 3.4)
const determine = asyncHandler(async (req, res) => {
  const { claim, project, role } = await loadClaim(req, res);
  if (!["engineer", "admin"].includes(role)) {
    res.status(403);
    throw new Error("Only the Engineer can make a determination");
  }

  const { decision, eotGranted, costGranted, notes } = req.body;
  if (!["Accepted", "Partially accepted", "Rejected"].includes(decision)) {
    res.status(400);
    throw new Error("decision must be Accepted, Partially accepted or Rejected");
  }

  claim.determination = {
    decision,
    eotGranted: Number(eotGranted) || 0,
    costGranted: Number(costGranted) || 0,
    notes,
    determinedBy: req.user._id,
    determinedAt: new Date(),
  };

  if (claim.status !== "Under Determination" && claim.status !== "Agreed" && claim.status !== "Disputed") {
    claim.history.push({
      from: claim.status,
      to: "Under Determination",
      by: req.user._id,
      note: "Engineer's determination issued",
    });
    claim.status = "Under Determination";
  }
  await claim.save();

  const audience = projectAudience(project, req.user._id);
  await Promise.all(
    audience.map((user) =>
      notify({
        user,
        claim: claim._id,
        project: project._id,
        title: `Determination issued: ${claim.title}`,
        message: `Decision: ${decision}. EOT granted: ${claim.determination.eotGranted} days. Cost granted: ${claim.determination.costGranted}.`,
        level: "info",
      })
    )
  );

  const fresh = await populateClaim(Claim.findById(claim._id));
  res.json({ success: true, data: withDaysLeft(fresh), allowedNextStatuses: allowedNext(role, fresh.status) });
});

// POST /api/claims/:id/documents  (multipart, field "file")
const uploadDocument = asyncHandler(async (req, res) => {
  const { claim, role } = await loadClaim(req, res);
  if (role === "employer") {
    res.status(403);
    throw new Error("Employers can view documents but not upload");
  }
  if (!req.file) {
    res.status(400);
    throw new Error("Attach a file in the 'file' field");
  }

  const stored = await uploadFile(req.file);
  claim.documents.push({
    name: req.file.originalname,
    url: stored.url,
    publicId: stored.publicId,
    uploadedBy: req.user._id,
  });
  await claim.save();

  const fresh = await populateClaim(Claim.findById(claim._id));
  res.status(201).json({ success: true, data: withDaysLeft(fresh) });
});

// DELETE /api/claims/:id/documents/:docId
const deleteDocument = asyncHandler(async (req, res) => {
  const { claim, role } = await loadClaim(req, res);
  const doc = claim.documents.id(req.params.docId);
  if (!doc) {
    res.status(404);
    throw new Error("Document not found");
  }
  const isUploader = idOf(doc.uploadedBy) === req.user._id.toString();
  if (!isUploader && !["engineer", "admin"].includes(role)) {
    res.status(403);
    throw new Error("Only the uploader or the Engineer can delete this document");
  }

  await deleteFile(doc.publicId);
  doc.deleteOne();
  await claim.save();

  const fresh = await populateClaim(Claim.findById(claim._id));
  res.json({ success: true, data: withDaysLeft(fresh) });
});

// DELETE /api/claims/:id  (engineer/admin)
const deleteClaim = asyncHandler(async (req, res) => {
  const { claim, role } = await loadClaim(req, res);
  if (!["engineer", "admin"].includes(role)) {
    res.status(403);
    throw new Error("Only the Engineer can delete a claim");
  }
  await Promise.all(claim.documents.map((d) => deleteFile(d.publicId)));
  await claim.deleteOne();
  res.json({ success: true, message: "Claim deleted" });
});

module.exports = {
  listClaims,
  createClaim,
  getClaim,
  updateClaim,
  changeStatus,
  determine,
  uploadDocument,
  deleteDocument,
  deleteClaim,
  allowedNext,
};
