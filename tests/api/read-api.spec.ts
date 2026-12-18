import { dateFields, isIsoDateTime } from "../../src/lib/json-dates.ts";
import { foreignOrigin, unknownProjectSlug, unknownTestId } from "../../src/data/test-data.ts";
import { expect, test } from "../fixtures.ts";

// Read-only checks of the public read API (REQ-MOB-005 to 008). Safe to run against the live app.

test("TC-GEN-003: Read API answers without credentials", { tag: ["@P2", "@smoke"] }, async ({ playwright, baseURL }) => {
  // A fresh request context with no stored state or Authorization header.
  const anonymous = await playwright.request.newContext({ baseURL });
  const response = await anonymous.get("/api/projects");
  expect(response.status()).toBe(200);
  const body: unknown = await response.json();
  expect(body).toMatchObject({ projects: expect.arrayContaining([expect.objectContaining({ slug: expect.any(String) })]) });
  await anonymous.dispose();
});

test("TC-MOB-012: Tests endpoint for an unknown project returns 404", { tag: ["@P2", "@smoke"] }, async ({ api }) => {
  const response = await api.projectTestsResponse(unknownProjectSlug());
  expect(response.status()).toBe(404);
});

test("TC-MOB-015: Single-test endpoint with an unknown id returns 404", { tag: ["@P2", "@smoke"] }, async ({ api }) => {
  const response = await api.testResponse(unknownTestId());
  expect(response.status()).toBe(404);
});

test(
  "TC-MOB-016: Read responses carry generatedAt, ISO dates and an open CORS header",
  { tag: ["@P1", "@smoke"] },
  async ({ api }) => {
    const { project, tests } = await api.projectWithTests();
    const [flakiest] = tests;
    if (!flakiest) throw new Error("projectWithTests returned no tests");

    const responses = [await api.projectsResponse(), await api.projectTestsResponse(project.slug), await api.testResponse(flakiest.testId)];
    for (const response of responses) {
      await test.step(new URL(response.url()).pathname, async () => {
        expect(response.status()).toBe(200);
        expect(response.headers()["access-control-allow-origin"]).toBe("*");
        const body: unknown = await response.json();
        const fields = dateFields(body);
        expect(fields.map((f) => f.path)).toContain("generatedAt");
        for (const field of fields) expect(isIsoDateTime(field.value), `${field.path} = ${String(field.value)}`).toBe(true);
      });
    }
  },
);

test("TC-MOB-017: 404 responses from the read API also allow any origin", { tag: ["@P3", "@smoke"] }, async ({ request }) => {
  const response = await request.get(`/api/tests/${unknownTestId()}`, { headers: { origin: foreignOrigin() } });
  expect(response.status()).toBe(404);
  expect(response.headers()["content-type"]).toContain("application/json");
  expect(response.headers()["access-control-allow-origin"]).toBe("*");
});
