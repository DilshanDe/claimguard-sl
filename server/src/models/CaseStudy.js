const mongoose = require("mongoose");

const caseStudySchema = new mongoose.Schema(
  {
    project: { type: String, required: true, trim: true },
    country: { type: String, default: "Sri Lanka" },
    claimType: { type: String, required: true },
    ribaStage: { type: Number, min: 0, max: 7, required: true },
    clauses: [{ type: String }],
    summary: { type: String },
    outcome: { type: String },
    source: { type: String },
  },
  { timestamps: true }
);

caseStudySchema.index({ project: "text", claimType: "text", summary: "text" });

module.exports = mongoose.model("CaseStudy", caseStudySchema);
