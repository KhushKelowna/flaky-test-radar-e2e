import { describe, expect, it } from "vitest";
import { dateFields, isIsoDateTime } from "./json-dates.ts";

describe("dateFields", () => {
  it("REQ-CI-002: finds every field named like a date, however deep", () => {
    const body = { generatedAt: "a", test: { history: [{ startedAt: "b" }, { startedAt: "c" }], lastFailureAt: null } };
    expect(dateFields(body)).toEqual([
      { path: "generatedAt", value: "a" },
      { path: "test.history.0.startedAt", value: "b" },
      { path: "test.history.1.startedAt", value: "c" },
    ]);
  });

  it("REQ-CI-002: ignores fields that only contain 'At' in the middle", () => {
    expect(dateFields({ attempts: 1, atlas: "x" })).toEqual([]);
  });
});

describe("isIsoDateTime", () => {
  it.each(["2026-12-18T00:24:47.691Z", "2026-12-18T00:24:47Z", "2026-12-18T01:24:47+01:00"])("REQ-CI-002: accepts %s", (value) => {
    expect(isIsoDateTime(value)).toBe(true);
  });

  it.each(["2026-12-18", "Fri, 18 Dec 2026 00:24:47 GMT", "1797553487629", 1797553487629, "2026-13-40T00:00:00Z"])(
    "REQ-CI-002: rejects %s",
    (value) => {
      expect(isIsoDateTime(value)).toBe(false);
    },
  );
});
