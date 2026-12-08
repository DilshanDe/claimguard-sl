const mongoose = require("mongoose");

const checkSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true },
    ribaStage: { type: Number, min: 0, max: 7, required: true },
    traditionalStage: { type: String },
    claimType: { type: String, required: true },
    description: { type: String, required: true },
    clauses: [{ type: String }],
    caseStudies: [{ type: mongoose.Schema.Types.ObjectId, ref: "CaseStudy" }],
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

checkSchema.index({ ribaStage: 1, order: 1 });

module.exports = mongoose.model("Check", checkSchema);
