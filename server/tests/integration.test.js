/**
 * Full API flow against a real MongoDB.
 * Runs only when MONGO_URI_TEST is set, e.g. (PowerShell):
 *   $env:MONGO_URI_TEST="mongodb://127.0.0.1:27017/claimguard_test"; npm test
 * The test database is dropped at the end.
 */
process.env.JWT_SECRET = process.env.JWT_SECRET || "test-secret";
process.env.NODE_ENV = "test";
process.env.DEFAULT_TIME_BAR_DAYS = "28";

const URI = process.env.MONGO_URI_TEST;
const maybe = URI ? describe : describe.skip;

const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../src/app");
const RibaStage = require("../src/models/RibaStage");
const Clause = require("../src/models/Clause");
const CaseStudy = require("../src/models/CaseStudy");
const Check = require("../src/models/Check");
const Claim = require("../src/models/Claim");
const Notification = require("../src/models/Notification");
const { runDeadlineCheck } = require("../src/jobs/deadlineAlerts");

maybe("ClaimGuard API flow (MongoDB)", () => {
  const ctx = {};
  const auth = (token) => ({ Authorization: `Bearer ${token}` });

  beforeAll(async () => {
    await mongoose.connect(URI);
    await mongoose.connection.dropDatabase();

    await RibaStage.insertMany(require("../src/seed/ribaStages.json"));
    await Clause.insertMany(require("../src/seed/clauses.json"));
    await Clause.updateOne({ clauseNo: "20.1" }, { timeBarDays: 28 });
    const cs = await CaseStudy.create({
      project: "Test project",
      claimType: "EOT for adverse weather",
      ribaStage: 5,
      clauses: ["8.4", "20.1"],
    });
    ctx.checks = await Check.insertMany([
      { code: "S5-001", ribaStage: 5, claimType: "EOT", description: "Weather risk", clauses: ["8.4"], caseStudies: [cs._id], order: 1 },
      { code: "S5-002", ribaStage: 5, claimType: "Variation", description: "Quantity risk", clauses: ["13.1"], order: 2 },
    ]);
  });

  afterAll(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
      await mongoose.disconnect();
    }
  });

  test("register engineer, contractor and an outsider", async () => {
    const mk = async (name, email, role) => {
      const res = await request(app).post("/api/auth/register").send({ name, email, password: "Password123", role });
      expect(res.status).toBe(201);
      return res.body;
    };
    ctx.eng = await mk("Eng", "eng@test.lk", "engineer");
    ctx.con = await mk("Con", "con@test.lk", "contractor");
    ctx.out = await mk("Out", "out@test.lk", "engineer");

    const dup = await request(app).post("/api/auth/register").send({ name: "X", email: "eng@test.lk", password: "Password123" });
    expect(dup.status).toBe(409);
  });

  test("admin role cannot be self-registered", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ name: "Sneaky", email: "sneaky@test.lk", password: "Password123", role: "admin" });
    expect(res.body.user.role).toBe("engineer");
  });

  test("login works and wrong password fails", async () => {
    const ok = await request(app).post("/api/auth/login").send({ email: "eng@test.lk", password: "Password123" });
    expect(ok.status).toBe(200);
    const bad = await request(app).post("/api/auth/login").send({ email: "eng@test.lk", password: "nope123" });
    expect(bad.status).toBe(401);
  });

  test("contractor cannot create a project", async () => {
    const res = await request(app).post("/api/projects").set(auth(ctx.con.token)).send({ name: "X" });
    expect(res.status).toBe(403);
  });

  test("engineer creates a project and adds the contractor", async () => {
    const res = await request(app)
      .post("/api/projects")
      .set(auth(ctx.eng.token))
      .send({ name: "Anatomy Building", currentRibaStage: 5, contractType: "Measurement" });
    expect(res.status).toBe(201);
    ctx.project = res.body.data;

    const add = await request(app)
      .post(`/api/projects/${ctx.project._id}/members`)
      .set(auth(ctx.eng.token))
      .send({ email: "con@test.lk", role: "contractor" });
    expect(add.status).toBe(201);
    expect(add.body.data.members).toHaveLength(1);
  });

  test("outsider cannot see the project", async () => {
    const res = await request(app).get(`/api/projects/${ctx.project._id}`).set(auth(ctx.out.token));
    expect(res.status).toBe(403);
    const list = await request(app).get("/api/projects").set(auth(ctx.out.token));
    expect(list.body.count).toBe(0);
  });

  test("wizard: add activity, skip a check, complete the stage, master plan", async () => {
    const base = `/api/projects/${ctx.project._id}/plans/5`;

    const get = await request(app).get(base).set(auth(ctx.eng.token));
    expect(get.status).toBe(200);
    expect(get.body.checks).toHaveLength(2);

    const early = await request(app).post(`${base}/complete`).set(auth(ctx.eng.token));
    expect(early.status).toBe(400);

    const add = await request(app)
      .post(`${base}/items`)
      .set(auth(ctx.eng.token))
      .send({ check: ctx.checks[0]._id, activity: "Keep daily rainfall records", owner: "Site QS", priority: "High" });
    expect(add.status).toBe(201);

    const conAdd = await request(app)
      .post(`${base}/items`)
      .set(auth(ctx.con.token))
      .send({ check: ctx.checks[0]._id, activity: "x" });
    expect(conAdd.status).toBe(403);

    const skip = await request(app).post(`${base}/skip`).set(auth(ctx.eng.token)).send({ check: ctx.checks[1]._id });
    expect(skip.status).toBe(200);

    const again = await request(app).get(base).set(auth(ctx.eng.token));
    expect(again.body.progress.percent).toBe(100);

    const done = await request(app).post(`${base}/complete`).set(auth(ctx.eng.token));
    expect(done.body.data.completed).toBe(true);

    const master = await request(app).get(`/api/projects/${ctx.project._id}/master-plan`).set(auth(ctx.eng.token));
    expect(master.body.summary.totalActivities).toBe(1);
    expect(master.body.sections[0].items[0].checkCode).toBe("S5-001");
  });

  test("contractor logs a claim; deadline uses clause 20.1 time-bar", async () => {
    const eventDate = new Date();
    const res = await request(app)
      .post(`/api/projects/${ctx.project._id}/claims`)
      .set(auth(ctx.con.token))
      .send({ title: "Heavy rain", claimType: "EOT", eventDate, clauses: "8.4, 20.1", eotDays: 10 });
    expect(res.status).toBe(201);
    ctx.claim = res.body.data;
    expect(ctx.claim.daysLeft).toBe(28);
    expect(ctx.claim.ribaStage).toBe(5);

    const notes = await request(app).get("/api/notifications").set(auth(ctx.eng.token));
    expect(notes.body.unreadCount).toBeGreaterThanOrEqual(1);
  });

  test("status rules: contractor submits, engineer determines", async () => {
    const url = `/api/claims/${ctx.claim._id}`;

    const jump = await request(app).patch(`${url}/status`).set(auth(ctx.con.token)).send({ status: "Agreed" });
    expect(jump.status).toBe(403);

    const s1 = await request(app).patch(`${url}/status`).set(auth(ctx.con.token)).send({ status: "Notice Submitted" });
    expect(s1.status).toBe(200);

    const conDet = await request(app).post(`${url}/determination`).set(auth(ctx.con.token)).send({ decision: "Accepted" });
    expect(conDet.status).toBe(403);

    const det = await request(app)
      .post(`${url}/determination`)
      .set(auth(ctx.eng.token))
      .send({ decision: "Partially accepted", eotGranted: 6, costGranted: 0, notes: "Rain records support 6 days" });
    expect(det.status).toBe(200);
    expect(det.body.data.status).toBe("Under Determination");

    const agreed = await request(app).patch(`${url}/status`).set(auth(ctx.eng.token)).send({ status: "Agreed" });
    expect(agreed.body.data.status).toBe("Agreed");
    expect(agreed.body.data.history.length).toBeGreaterThanOrEqual(4);
  });

  test("stats reflect the claim and checklist", async () => {
    const res = await request(app).get(`/api/projects/${ctx.project._id}/stats`).set(auth(ctx.eng.token));
    expect(res.status).toBe(200);
    const d = res.body.data;
    expect(d.totals.claims).toBe(1);
    expect(d.totals.eotGranted).toBe(6);
    expect(d.byStage[5].claims).toBe(1);
    expect(d.split.postPercent).toBe(100);
    expect(d.checks.percent).toBe(100);
  });

  test("deadline job: reminder at 7 days, then time-barred, sent once", async () => {
    const now = new Date();
    const inSeven = new Date(now.getTime() + 7 * 24 * 3600 * 1000);
    const c = await Claim.create({
      project: ctx.project._id,
      title: "Late shop drawings",
      claimType: "EOT",
      eventDate: now,
      noticeDeadline: inSeven,
      engineer: ctx.eng.user._id,
      createdBy: ctx.con.user._id,
    });

    const first = await runDeadlineCheck(now);
    expect(first.reminders).toBe(2);
    const second = await runDeadlineCheck(now);
    expect(second.reminders).toBe(0);

    const later = new Date(inSeven.getTime() + 2 * 24 * 3600 * 1000);
    const third = await runDeadlineCheck(later);
    expect(third.timeBarred).toBe(1);

    const fresh = await Claim.findById(c._id);
    expect(fresh.status).toBe("Time-barred");
    expect(await Notification.countDocuments({ alertKey: `${c._id}:time-barred` })).toBe(2);
  });

  test("engineer updates a clause time-bar from SBD 02", async () => {
    const res = await request(app)
      .patch("/api/clauses/8.4")
      .set(auth(ctx.eng.token))
      .send({ timeBarDays: 21 });
    expect(res.body.data.timeBarDays).toBe(21);

    const bad = await request(app).patch("/api/clauses/8.4").set(auth(ctx.con.token)).send({ timeBarDays: 5 });
    expect(bad.status).toBe(403);
  });

  test("deleting the project removes its claims and plans", async () => {
    const res = await request(app).delete(`/api/projects/${ctx.project._id}`).set(auth(ctx.eng.token));
    expect(res.status).toBe(200);
    expect(await Claim.countDocuments({ project: ctx.project._id })).toBe(0);
  });
});
