const mongoose = require("mongoose");

const actionItemSchema = new mongoose.Schema(
  {
    check: { type: mongoose.Schema.Types.ObjectId, ref: "Check", required: true },
    activity: { type: String, required: true, trim: true },
    owner: { type: String, trim: true },
    dueDate: { type: Date },
    priority: { type: String, enum: ["Low", "Medium", "High"], default: "Medium" },
    status: {
      type: String,
      enum: ["Not started", "In progress", "Done", "Not applicable"],
      default: "Not started",
    },
  },
  { timestamps: true }
);

const actionPlanSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    ribaStage: { type: Number, min: 0, max: 7, required: true },
    items: [actionItemSchema],
    skippedChecks: [{ type: mongoose.Schema.Types.ObjectId, ref: "Check" }],
    completed: { type: Boolean, default: false },
    completedAt: { type: Date },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

actionPlanSchema.index({ project: 1, ribaStage: 1 }, { unique: true });

module.exports = mongoose.model("ActionPlan", actionPlanSchema);
