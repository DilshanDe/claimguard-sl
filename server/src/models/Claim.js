const mongoose = require("mongoose");

const CLAIM_STATUSES = [
  "Notice Pending",
  "Notice Submitted",
  "Particulars Submitted",
  "Under Determination",
  "Agreed",
  "Disputed",
  "Time-barred",
];

const documentSchema = new mongoose.Schema({
  name: String,
  url: String,
  publicId: String,
  uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  uploadedAt: { type: Date, default: Date.now },
});

const historySchema = new mongoose.Schema(
  {
    from: String,
    to: String,
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    note: String,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const claimSchema = new mongoose.Schema(
  {
    project: { type: mongoose.Schema.Types.ObjectId, ref: "Project", required: true },
    title: { type: String, required: [true, "Claim title is required"], trim: true },
    claimType: { type: String, required: true },
    description: { type: String },
    ribaStage: { type: Number, min: 0, max: 7 },
    eventDate: { type: Date, required: true },
    noticeDeadline: { type: Date },
    clauses: [{ type: String }],
    eotDays: { type: Number, default: 0 },
    costAmount: { type: Number, default: 0 },
    status: { type: String, enum: CLAIM_STATUSES, default: "Notice Pending" },
    documents: [documentSchema],
    determination: {
      decision: { type: String, enum: ["Accepted", "Partially accepted", "Rejected"] },
      eotGranted: Number,
      costGranted: Number,
      notes: String,
      determinedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      determinedAt: Date,
    },
    history: [historySchema],
    engineer: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

claimSchema.index({ project: 1, status: 1 });
claimSchema.index({ noticeDeadline: 1 });

claimSchema.statics.STATUSES = CLAIM_STATUSES;

module.exports = mongoose.model("Claim", claimSchema);
