jest.mock("../src/models/Clause", () => ({ find: jest.fn() }));

const Clause = require("../src/models/Clause");
const { computeNoticeDeadline, daysLeft, startOfDay, DAY_MS } = require("../src/utils/timeBar");
const { allowedNext } = require("../src/controllers/claimController");
const { projectRoleOf } = require("../src/utils/projectAccess");
const { PAPER_BASELINE } = require("../src/controllers/statsController");

const mockClauses = (rows) => {
  Clause.find.mockReturnValue({ select: () => Promise.resolve(rows) });
};

describe("timeBar.daysLeft", () => {
  const now = new Date(2026, 11, 12, 15, 30);

  test("same day is 0", () => {
    expect(daysLeft(new Date(2026, 11, 12, 1, 0), now)).toBe(0);
  });
  test("future date counts whole days", () => {
    expect(daysLeft(new Date(2026, 11, 19), now)).toBe(7);
  });
  test("past date is negative", () => {
    expect(daysLeft(new Date(2026, 11, 10), now)).toBe(-2);
  });
  test("null deadline gives null", () => {
    expect(daysLeft(null, now)).toBeNull();
  });
});

describe("timeBar.computeNoticeDeadline", () => {
  const event = new Date(2026, 0, 1, 14, 0);

  beforeEach(() => {
    Clause.find.mockReset();
    delete process.env.DEFAULT_TIME_BAR_DAYS;
  });

  test("uses the shortest time-bar of the claim's clauses", async () => {
    mockClauses([{ timeBarDays: 28 }, { timeBarDays: 14 }]);
    const d = await computeNoticeDeadline(event, ["8.4", "20.1"]);
    expect(d.getTime()).toBe(startOfDay(event).getTime() + 14 * DAY_MS);
  });

  test("falls back to 28 days when no clause has a time-bar", async () => {
    mockClauses([]);
    const d = await computeNoticeDeadline(event, ["13.7"]);
    expect(d.getTime()).toBe(startOfDay(event).getTime() + 28 * DAY_MS);
  });

  test("respects DEFAULT_TIME_BAR_DAYS", async () => {
    process.env.DEFAULT_TIME_BAR_DAYS = "21";
    const d = await computeNoticeDeadline(event, []);
    expect(d.getTime()).toBe(startOfDay(event).getTime() + 21 * DAY_MS);
    expect(Clause.find).not.toHaveBeenCalled();
  });

  test("no event date gives null", async () => {
    expect(await computeNoticeDeadline(null, ["8.4"])).toBeNull();
  });
});

describe("claim status flow", () => {
  test("contractor can only submit notice and particulars", () => {
    expect(allowedNext("contractor", "Notice Pending")).toEqual(["Notice Submitted"]);
    expect(allowedNext("contractor", "Notice Submitted")).toEqual(["Particulars Submitted"]);
    expect(allowedNext("contractor", "Under Determination")).toEqual([]);
  });

  test("engineer decides after determination", () => {
    expect(allowedNext("engineer", "Under Determination")).toEqual(["Agreed", "Disputed"]);
    expect(allowedNext("admin", "Under Determination")).toEqual(["Agreed", "Disputed"]);
  });

  test("engineer can reopen a time-barred claim", () => {
    expect(allowedNext("engineer", "Time-barred")).toEqual(["Notice Submitted"]);
  });

  test("employer cannot change status", () => {
    expect(allowedNext("employer", "Notice Pending")).toEqual([]);
  });
});

describe("projectRoleOf", () => {
  const eng = { _id: "u1", role: "engineer" };
  const con = { _id: "u2", role: "contractor" };
  const out = { _id: "u3", role: "engineer" };
  const admin = { _id: "u9", role: "admin" };
  const project = {
    engineer: { _id: "u1" },
    members: [{ user: { _id: "u2" }, role: "contractor" }],
  };

  test("finds engineer, member and admin", () => {
    expect(projectRoleOf(project, eng)).toBe("engineer");
    expect(projectRoleOf(project, con)).toBe("contractor");
    expect(projectRoleOf(project, admin)).toBe("admin");
  });

  test("outsider has no role", () => {
    expect(projectRoleOf(project, out)).toBeNull();
  });
});

describe("paper baseline (Table 2)", () => {
  test("has 8 stages and adds to 100%", () => {
    expect(PAPER_BASELINE).toHaveLength(8);
    expect(PAPER_BASELINE.reduce((a, b) => a + b, 0)).toBe(100);
  });

  test("post-contract share matches the paper's 62%", () => {
    expect(PAPER_BASELINE.slice(5).reduce((a, b) => a + b, 0)).toBe(62);
  });
});
