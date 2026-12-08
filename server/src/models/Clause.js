const mongoose = require("mongoose");

const clauseSchema = new mongoose.Schema(
  {
    clauseNo: { type: String, required: true, unique: true, trim: true },
    title: { type: String, required: true },
    summary: { type: String },
    category: { type: String },
    timeBarDays: { type: Number, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Clause", clauseSchema);
