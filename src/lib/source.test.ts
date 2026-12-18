import { describe, expect, it } from "vitest";
import { parseCaseSource, rawFileUrl } from "./source.ts";

const valid = {
  repo: "KhushKelowna/spec-to-test-cases",
  commit: "1e2e3db4e09aa946af198f3d9562c4033e48020e",
  dir: "test-cases",
  files: ["dashboard.yaml", "mobile.yaml"],
};

describe("case source", () => {
  it("REQ-CASE-001: builds the raw URL of a file at the pinned commit", () => {
    expect(rawFileUrl(parseCaseSource(valid), "mobile.yaml")).toBe(
      "https://raw.githubusercontent.com/KhushKelowna/spec-to-test-cases/1e2e3db4e09aa946af198f3d9562c4033e48020e/test-cases/mobile.yaml",
    );
  });

  it("REQ-CASE-001: requires a full 40-character commit SHA", () => {
    expect(() => parseCaseSource({ ...valid, commit: "1e2e3db" })).toThrow();
  });

  it("REQ-CASE-002: rejects file names that could leave the cases folder", () => {
    expect(() => parseCaseSource({ ...valid, files: ["../secrets.yaml"] })).toThrow();
  });
});
