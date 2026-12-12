const express = require("express");
const { protect } = require("../middleware/auth");
const { upload } = require("../middleware/upload");
const {
  getClaim,
  updateClaim,
  changeStatus,
  determine,
  uploadDocument,
  deleteDocument,
  deleteClaim,
} = require("../controllers/claimController");

const router = express.Router();

router.use(protect);

router.get("/:id", getClaim);
router.patch("/:id", updateClaim);
router.delete("/:id", deleteClaim);
router.patch("/:id/status", changeStatus);
router.post("/:id/determination", determine);
router.post("/:id/documents", upload.single("file"), uploadDocument);
router.delete("/:id/documents/:docId", deleteDocument);

module.exports = router;
