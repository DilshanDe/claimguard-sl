const express = require("express");
const {
  getStages,
  getClauses,
  getClause,
  updateClause,
  getChecks,
  getCaseStudies,
  createCaseStudy,
} = require("../controllers/referenceController");
const { protect } = require("../middleware/auth");
const { requireRole } = require("../middleware/role");

const router = express.Router();

// protect is added per route so this router never blocks other /api routes
router.get("/stages", protect, getStages);
router.get("/clauses", protect, getClauses);
router.get("/clauses/:clauseNo", protect, getClause);
router.patch("/clauses/:clauseNo", protect, requireRole("engineer", "admin"), updateClause);
router.get("/checks", protect, getChecks);
router.get("/case-studies", protect, getCaseStudies);
router.post("/case-studies", protect, requireRole("engineer", "admin"), createCaseStudy);

module.exports = router;
