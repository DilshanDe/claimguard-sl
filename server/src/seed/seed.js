require("dotenv").config();
const mongoose = require("mongoose");

const RibaStage = require("../models/RibaStage");
const Clause = require("../models/Clause");
const CaseStudy = require("../models/CaseStudy");
const Check = require("../models/Check");
const User = require("../models/User");

const ribaStages = require("./ribaStages.json");
const clauses = require("./clauses.json");
const caseStudies = require("./caseStudies.json");

const DEMO_USER = {
  name: "Demo Engineer",
  email: "engineer@claimguard.lk",
  password: "Password123",
  role: "engineer",
  organization: "ClaimGuard Demo",
};

async function seed() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("[OK] Connected to MongoDB");

  await Promise.all([
    RibaStage.deleteMany({}),
    Clause.deleteMany({}),
    CaseStudy.deleteMany({}),
    Check.deleteMany({}),
  ]);
  console.log("[OK] Cleared reference collections");

  await RibaStage.insertMany(ribaStages);
  console.log(`[OK] RIBA stages: ${ribaStages.length}`);

  await Clause.insertMany(clauses);
  console.log(`[OK] Clauses: ${clauses.length}`);

  const insertedCases = await CaseStudy.insertMany(
    caseStudies.map((c) => ({ ...c, source: "IRC 2026 Paper ID 469 - Table 3" }))
  );
  console.log(`[OK] Case studies: ${insertedCases.length}`);

  const counters = {};
  const checks = insertedCases.map((cs) => {
    counters[cs.ribaStage] = (counters[cs.ribaStage] || 0) + 1;
    const n = String(counters[cs.ribaStage]).padStart(3, "0");
    return {
      code: `S${cs.ribaStage}-${n}`,
      ribaStage: cs.ribaStage,
      claimType: cs.claimType,
      description: `Identify and mitigate the risk of: ${cs.claimType}. Review SBD 02 Cl. ${cs.clauses.join(", ")}.`,
      clauses: cs.clauses,
      caseStudies: [cs._id],
      order: counters[cs.ribaStage],
    };
  });
  await Check.insertMany(checks);
  console.log(`[OK] Checks: ${checks.length}`);

  const existing = await User.findOne({ email: DEMO_USER.email });
  if (!existing) {
    await User.create(DEMO_USER);
    console.log(`[OK] Demo user: ${DEMO_USER.email} / ${DEMO_USER.password}`);
  } else {
    console.log("[OK] Demo user already exists");
  }

  await mongoose.disconnect();
  console.log("[DONE] Seeding complete");
}

seed().catch(async (err) => {
  console.error("[ERROR] Seed failed:", err.message);
  await mongoose.disconnect();
  process.exit(1);
});
