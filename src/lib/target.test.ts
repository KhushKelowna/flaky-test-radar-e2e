import { describe, expect, it } from "vitest";
import { LIVE_HOSTS, noDemoProblem, seedingProblem, projectSlug } from "./target.ts";

describe("seedingProblem", () => {
  it("REQ-SEED-002: refuses the live app", () => {
    expect(seedingProblem(`https://${LIVE_HOSTS[0]}`, "npm run x --")).toMatch(/live app/);
  });

  it("REQ-SEED-002: refuses a live URL even with a path or different case", () => {
    expect(seedingProblem("HTTPS://Flaky-Test-Radar.vercel.app/dashboard", "cmd")).toMatch(/live app/);
  });

  it("REQ-SEED-003: explains how to start the local app when no register command is set", () => {
    expect(seedingProblem("http://localhost:3000", undefined)).toMatch(/RADAR_REGISTER_CMD.*README/s);
    expect(seedingProblem("http://localhost:3000", "  ")).toMatch(/RADAR_REGISTER_CMD/);
  });

  it("REQ-SEED-001: allows a local app with a register command", () => {
    expect(seedingProblem("http://localhost:3000", "npm --prefix .app run -s project:register --")).toBeNull();
  });

  it("REQ-SEED-002: refuses a missing or invalid base URL", () => {
    expect(seedingProblem(undefined, "cmd")).toMatch(/BASE_URL/);
    expect(seedingProblem("not a url", "cmd")).toMatch(/BASE_URL/);
  });
});

describe("noDemoProblem", () => {
  const DB = "postgresql://localhost/radar_no_demo";

  it("REQ-SEED-007: allows a local copy with its database and a register command", () => {
    expect(noDemoProblem("http://localhost:3001", DB, "cmd")).toBeNull();
  });

  it("REQ-SEED-007: explains how to start the copy when a setting is missing", () => {
    expect(noDemoProblem(undefined, DB, "cmd")).toMatch(/start-no-demo-app\.sh/);
    expect(noDemoProblem("http://localhost:3001", " ", "cmd")).toMatch(/start-no-demo-app\.sh/);
  });

  it("REQ-SEED-007: keeps the rules for seeding", () => {
    expect(noDemoProblem(`https://${LIVE_HOSTS[0]}`, DB, "cmd")).toMatch(/live app/);
    expect(noDemoProblem("http://localhost:3001", DB, undefined)).toMatch(/RADAR_REGISTER_CMD/);
  });
});

describe("projectSlug", () => {
  it("REQ-SEED-001: makes a valid, unique-looking slug from a test case ID", () => {
    expect(projectSlug("TC-DASH-007", "a1b2c3")).toBe("tc-dash-007-a1b2c3");
  });

  it("REQ-SEED-001: drops characters the app does not allow in slugs", () => {
    expect(projectSlug("My Test!", "X9")).toBe("my-test-x9");
  });
});
