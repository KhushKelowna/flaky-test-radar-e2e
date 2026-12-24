import { ciRunUrl, commitSha, REPORT_TEXT, seedIds, suiteName, testName, withNul, WRONG_TOKEN } from "../../src/data/test-data.ts";
import { historyRuns, junitXml, playwrightJson, rawJunitXml } from "../../src/lib/seed.ts";
import { expect, test } from "../fixtures.ts";

// Ingest API (REQ-INGEST-001, 002, 016). Each test seeds its own project.

test("TC-INGEST-002: Upload with no Authorization header returns 401", { tag: ["@P1"] }, async ({ seed, api }) => {
  // Seeds an empty project so "no run is stored" can be checked through the read API.
  const project = await seed.project();
  const subject = { suite: suiteName(), name: testName() };
  const [run] = historyRuns(subject, ["passed"], { branch: "main", now: new Date(), ids: seedIds() });
  if (!run) throw new Error("No seed run built");

  const response = await project.uploadWithoutAuth(run);

  expect(response.status()).toBe(401);
  expect(await api.projectTests(project.slug)).toEqual([]);
});

test("TC-INGEST-003: Upload with a wrong token returns 401", { tag: ["@P1"] }, async ({ seed, api }) => {
  // Seeds an empty project so "no run is stored" can be checked through the read API. Other
  // projects are not checked: the read API is per project and the token matches none.
  const project = await seed.project();
  const subject = { suite: suiteName(), name: testName() };
  const [run] = historyRuns(subject, ["passed"], { branch: "main", now: new Date(), ids: seedIds() });
  if (!run) throw new Error("No seed run built");

  const response = await project.uploadWithAuthorization(run, `Bearer ${WRONG_TOKEN}`);

  expect(response.status()).toBe(401);
  expect(await api.projectTests(project.slug)).toEqual([]);
});

test("TC-INGEST-010: Upload with Content-Type text/plain returns 415", { tag: ["@P2"] }, async ({ seed, api }) => {
  // Seeds an empty project so "no run is stored" can be checked through the read API.
  const project = await seed.project();
  const subject = { suite: suiteName(), name: testName() };
  const [run] = historyRuns(subject, ["passed"], { branch: "main", now: new Date(), ids: seedIds() });
  if (!run) throw new Error("No seed run built");

  const response = await project.uploadWithContentType(run, "text/plain");

  expect(response.status()).toBe(415);
  expect(await api.projectTests(project.slug)).toEqual([]);
});

test("TC-INGEST-058: JUnit test name with a decimal character reference is stored decoded", { tag: ["@P1"] }, async ({ seed, api }) => {
  const project = await seed.project();

  const response = await project.uploadReport(rawJunitXml({ suite: suiteName(), xmlName: REPORT_TEXT.decimal.xml }), "application/xml");

  expect(response.status()).toBe(201);
  expect((await api.projectTests(project.slug)).map((t) => t.name)).toEqual([REPORT_TEXT.decimal.stored]);
});

test("TC-INGEST-059: JUnit failure message with a line break reference is stored with a line break", { tag: ["@P2"] }, async ({ seed, api }) => {
  const project = await seed.project();
  const subject = { suite: suiteName(), name: testName() };

  const response = await project.uploadReport(rawJunitXml({ suite: subject.suite, xmlName: subject.name, xmlMessage: REPORT_TEXT.lineBreak.xml }), "application/xml");

  expect(response.status()).toBe(201);
  const detail = await api.testDetail(await api.testId(project.slug, subject));
  expect(detail.latestFailure?.message).toBe(REPORT_TEXT.lineBreak.stored);
});

test("TC-INGEST-060: JUnit test name with a hexadecimal character reference is stored decoded", { tag: ["@P2"] }, async ({ seed, api }) => {
  const project = await seed.project();

  const response = await project.uploadReport(rawJunitXml({ suite: suiteName(), xmlName: REPORT_TEXT.hexadecimal.xml }), "application/xml");

  expect(response.status()).toBe(201);
  expect((await api.projectTests(project.slug)).map((t) => t.name)).toEqual([REPORT_TEXT.hexadecimal.stored]);
});

test("TC-INGEST-061: JUnit test name that shows a character reference as text is decoded only once", { tag: ["@P2"] }, async ({ seed, api }) => {
  const project = await seed.project();

  const response = await project.uploadReport(rawJunitXml({ suite: suiteName(), xmlName: REPORT_TEXT.escapedReference.xml }), "application/xml");

  expect(response.status()).toBe(201);
  expect((await api.projectTests(project.slug)).map((t) => t.name)).toEqual([REPORT_TEXT.escapedReference.stored]);
});

test("TC-INGEST-062: Playwright test title that contains a character reference is stored unchanged", { tag: ["@P2"] }, async ({ seed, api }) => {
  const project = await seed.project();

  const response = await project.uploadReport(playwrightJson({ suite: suiteName(), name: REPORT_TEXT.referenceInJson }), "application/json");

  expect(response.status()).toBe(201);
  expect((await api.projectTests(project.slug)).map((t) => t.name)).toEqual([REPORT_TEXT.referenceInJson]);
});

test("TC-INGEST-063: Playwright error message with a NUL character is stored without it", { tag: ["@P1"] }, async ({ seed, api }) => {
  const project = await seed.project();
  const subject = { suite: suiteName(), name: testName() };

  const response = await project.uploadReport(playwrightJson({ ...subject, message: REPORT_TEXT.nulInMessage.sent }), "application/json");

  expect(response.status()).toBe(201);
  const detail = await api.testDetail(await api.testId(project.slug, subject));
  expect(detail.latestFailure?.message).toBe(REPORT_TEXT.nulInMessage.stored);
});

test("TC-INGEST-064: NUL character in any query parameter returns 400 and nothing is stored", { tag: ["@P1"] }, async ({ seed, api }) => {
  const project = await seed.project();
  const report = junitXml([{ suite: suiteName(), name: testName(), status: "passed" }]);
  const queries = [
    { commit: withNul(commitSha()) },
    { branch: withNul("main") },
    { runUrl: withNul(ciRunUrl()) },
    { startedAt: withNul(new Date().toISOString()) },
  ];

  for (const query of queries) {
    const response = await project.uploadReport(report, "application/xml", query);
    expect(response.status(), `NUL in ${Object.keys(query).join()}`).toBe(400);
  }

  expect(await api.projectTests(project.slug)).toEqual([]);
});

test("TC-INGEST-073: Playwright test title with a NUL character is stored without it", { tag: ["@P2"] }, async ({ seed, api }) => {
  const project = await seed.project();

  const response = await project.uploadReport(playwrightJson({ suite: suiteName(), name: REPORT_TEXT.nulInTitle.sent }), "application/json");

  expect(response.status()).toBe(201);
  expect((await api.projectTests(project.slug)).map((t) => t.name)).toEqual([REPORT_TEXT.nulInTitle.stored]);
});

test("TC-INGEST-074: JUnit character reference to NUL is removed from the stored test name", { tag: ["@P3"] }, async ({ seed, api }) => {
  const project = await seed.project();

  const response = await project.uploadReport(rawJunitXml({ suite: suiteName(), xmlName: REPORT_TEXT.nulReference.xml }), "application/xml");

  expect(response.status()).toBe(201);
  expect((await api.projectTests(project.slug)).map((t) => t.name)).toEqual([REPORT_TEXT.nulReference.stored]);
});
