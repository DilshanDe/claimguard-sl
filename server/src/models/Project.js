const mongoose = require("mongoose");

const memberSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: {
      type: String,
      enum: ["engineer", "employer", "contractor"],
      required: true,
    },
  },
  { _id: false }
);

const projectSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, "Project name is required"], trim: true },
    description: { type: String, trim: true },
    projectType: { type: String, trim: true },
    contractType: {
      type: String,
      enum: ["Measurement", "Lump Sum", "Cost Reimbursement"],
      default: "Measurement",
    },
    location: { type: String, trim: true },
    contractSum: { type: Number, default: 0 },
    startDate: { type: Date },
    timeForCompletion: { type: Number },
    currentRibaStage: { type: Number, min: 0, max: 7, default: 0 },
    engineer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    members: [memberSchema],
    status: {
      type: String,
      enum: ["Active", "Completed", "On Hold"],
      default: "Active",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Project", projectSchema);
