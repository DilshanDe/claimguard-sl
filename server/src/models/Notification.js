const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    claim: { type: mongoose.Schema.Types.ObjectId, ref: "Claim" },
    title: { type: String, required: true },
    message: { type: String },
    level: { type: String, enum: ["info", "warning", "danger"], default: "info" },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
);

notificationSchema.index({ user: 1, read: 1, createdAt: -1 });

module.exports = mongoose.model("Notification", notificationSchema);
