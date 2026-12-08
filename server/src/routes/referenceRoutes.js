const express = require("express");
const {
  getStages,
  getClauses,
  getClause,
  getChecks,
  getCaseStudies,
} = require("../controllers/referenceController");
const { protect } = require("../middleware/auth");

const router = express.Router();

router.use(protect);

router.get("/stages", getStages);
router.get("/clauses", getClauses);
router.get("/clauses/:clauseNo", getClause);
router.get("/checks", getChecks);
router.get("/case-studies", getCaseStudies);

module.exports = router;
