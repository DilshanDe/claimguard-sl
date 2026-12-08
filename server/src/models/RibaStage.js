const mongoose = require("mongoose");

const ribaStageSchema = new mongoose.Schema(
  {
    stageNo: { type: Number, required: true, unique: true, min: 0, max: 7 },
    name: { type: String, required: true },
    description: { type: String },
    traditionalStages: [{ type: String }],
    phase: {
      type: String,
      enum: ["Pre-contract", "Post-contract"],
      required: true,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("RibaStage", ribaStageSchema);
