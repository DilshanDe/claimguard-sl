// Route tests that do not need a database
process.env.JWT_SECRET = "test-secret";
process.env.JOB_SECRET = "job-secret";
process.env.NODE_ENV = "test";

const request = require("supertest");
const app = require("../src/app");

describe("public routes", () => {
  test("GET /api/health", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test("unknown route returns 404, not 401", async () => {
    const res = await request(app).get("/api/does-not-exist");
    expect(res.status).toBe(404);
  });

  test("invalid JSON body returns 400", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad json");
    expect(res.status).toBe(400);
  });
});

describe("auth validation", () => {
  test("register needs a valid email and password", async () => {
    const res = await request(app).post("/api/auth/register").send({ name: "A", email: "x", password: "1" });
    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/email/i);
  });
});

describe("protected routes reject missing or bad tokens", () => {
  const paths = [
    ["get", "/api/projects"],
    ["post", "/api/projects"],
    ["get", "/api/claims/507f1f77bcf86cd799439011"],
    ["get", "/api/notifications"],
    ["get", "/api/stats/overview"],
    ["get", "/api/stages"],
    ["get", "/api/case-studies"],
    ["post", "/api/jobs/check-deadlines/run"],
  ];

  test.each(paths)("%s %s without token -> 401", async (method, path) => {
    const res = await request(app)[method](path);
    expect(res.status).toBe(401);
  });

  test("bad token -> 401", async () => {
    const res = await request(app).get("/api/projects").set("Authorization", "Bearer nope");
    expect(res.status).toBe(401);
    expect(res.body.message).toMatch(/token/i);
  });
});

describe("job endpoint", () => {
  test("wrong secret -> 401", async () => {
    const res = await request(app).get("/api/jobs/check-deadlines").set("x-job-secret", "wrong");
    expect(res.status).toBe(401);
  });
});
