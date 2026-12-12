const express = require("express");
const { protect } = require("../middleware/auth");
const { requireRole } = require("../middleware/role");
const {
  listProjects,
  createProject,
  getProject,
  updateProject,
  updateStage,
  deleteProject,
  addMember,
  removeMember,
} = require("../controllers/projectController");
const {
  listPlans,
  getPlan,
  addItem,
  updateItem,
  deleteItem,
  toggleSkip,
  completePlan,
  reopenPlan,
  getMasterPlan,
} = require("../controllers/planController");
const { listClaims, createClaim } = require("../controllers/claimController");
const { projectStats } = require("../controllers/statsController");

const router = express.Router();

router.use(protect);

// Projects
router.get("/", listProjects);
router.post("/", requireRole("engineer", "admin"), createProject);
router.get("/:id", getProject);
router.patch("/:id", updateProject);
router.delete("/:id", deleteProject);
router.patch("/:id/stage", updateStage);
router.post("/:id/members", addMember);
router.delete("/:id/members/:userId", removeMember);
router.get("/:id/stats", projectStats);

// Action plans (Figure 2 wizard)
router.get("/:id/plans", listPlans);
router.get("/:id/master-plan", getMasterPlan);
router.get("/:id/plans/:stage", getPlan);
router.post("/:id/plans/:stage/items", addItem);
router.patch("/:id/plans/:stage/items/:itemId", updateItem);
router.delete("/:id/plans/:stage/items/:itemId", deleteItem);
router.post("/:id/plans/:stage/skip", toggleSkip);
router.post("/:id/plans/:stage/complete", completePlan);
router.post("/:id/plans/:stage/reopen", reopenPlan);

// Claims of a project
router.get("/:id/claims", listClaims);
router.post("/:id/claims", createClaim);

module.exports = router;
