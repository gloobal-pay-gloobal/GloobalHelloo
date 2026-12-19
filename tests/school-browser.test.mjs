// GLOOBAL School, part 1: the Question Centre (19 Dec 2026). Helloo's real
// screens against GLOOBAL's REAL Question Centre code
// (server/lib/questionCentre.js on in-memory models, mounted in Express):
// a parent adds a child with consent, the child plays today's set (the test
// picks answers by reading the question bank, the way a child who knows
// would), sees the right answers and a badge, starts a challenge and shares
// the code; a brother takes the challenge from the link; the weekly contest
// runs with its clock; the leaderboard shows them.
//
//   node --test tests/school-browser.test.mjs
//   SHOTS=/some/folder node --test tests/school-browser.test.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLOOBAL = process.env.GLOOBAL_ROOT || path.join(ROOT, "..", "gloobalv3");
const PREVIEW = path.join(ROOT, "gloobal-helloo-preview");
const DIST = path.join(PREVIEW, "dist");
const ORIGIN = "https://helloo.test";
const harness = await import(pathToFileURL(path.join(GLOOBAL, "tests", "browser-harness.mjs")).href);
const { fakeModel } = await import(pathToFileURL(path.join(GLOOBAL, "tests", "fake-models.mjs")).href);
const { installApi, ACCOUNTS, API_ORIGIN } = harness;
const greq = createRequire(path.join(GLOOBAL, "package.json"));
const { chromium } = greq("playwright");
const express = greq("./server/node_modules/express");
const { createQuestionCentre } = greq("./server/lib/questionCentre.js");
const { QUESTIONS } = greq("./server/lib/schoolQuestions.js");
const A = ACCOUNTS.india;
const SHOTS = process.env.SHOTS || "";

let browser;
before(() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
});
after(async () => { if (browser) await browser.close(); });

const oid = (n) => n.toString(16).padStart(24, "0");
async function realServer() {
  let n = 1;
  const SchoolKid = fakeModel(), SchoolRound = fakeModel();
  for (const M of [SchoolKid, SchoolRound]) { const create = M.create.bind(M); M.create = async (doc, o) => create(Array.isArray(doc) ? doc : { _id: oid(n++), ...doc }, o); }
  const qc = createQuestionCentre({ SchoolKid, SchoolRound, weeklyAlways: true });
  const ex = express();
  ex.use(express.json());
  qc.mount(ex, { requireAuth: (req, res, next) => { req.authUser = { _id: oid(777) }; next(); } });
  const server = await new Promise((ok) => { const s = ex.listen(0, "127.0.0.1", () => ok(s)); });
  return { qc, SchoolKid, SchoolRound, server, base: `http://127.0.0.1:${server.address().port}` };
}

async function open(srv, at) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 }, serviceWorkers: "block", locale: "en-GB", deviceScaleFactor: SHOTS ? 2 : 1 });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  await context.route(`${API_ORIGIN}/api/helloo/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }] });
    if (p === "/api/helloo/chats") return j({ chats: [] });
    if (p === "/api/helloo/calls") return j({ calls: [] });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    return j({ asks: [], prices: {}, blocked: [], invites: [], contacts: [], shops: [], messages: [], more: false });
  });
  await context.route(`${API_ORIGIN}/api/school**`, async (route) => {
    const req = route.request(); const url = new URL(req.url());
    const res = await fetch(srv.base + url.pathname + url.search, { method: req.method(), headers: { "content-type": "application/json" }, body: ["GET", "HEAD"].includes(req.method()) ? undefined : req.postDataBuffer() });
    return route.fulfill({ status: res.status, contentType: "application/json", headers: { "access-control-allow-origin": "*" }, body: Buffer.from(await res.arrayBuffer()) });
  });
  await context.route(`${ORIGIN}/**`, (route) => {
    let f = path.join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 864e5 })).toString("base64url") + ".sig";
  await context.addInitScript(({ A, token }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency, accountId: "acc-a" }, phoneNumber: A.mobileNumber, token, savedAt: Date.now(), loggedInAt: new Date().toISOString(), biometricEnrolled: false }));
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1");
    localStorage.setItem("gloobal.hasRegistered.v1", "1");
  }, { A, token });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("dialog", (d) => d.accept());
  await page.goto(ORIGIN + at);
  await page.getByTestId("school").waitFor({ timeout: 20000 });
  return { context, page, errors };
}
const tap = async (loc) => { await loc.waitFor({ timeout: 15000 }); await loc.evaluate((n) => n.click()); };
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(250); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
const rightText = (q) => { const item = QUESTIONS.find((x) => x.q === q); assert.ok(item, `question in the bank: ${q}`); return item.options[0]; };

// Answers every question; `wrong` lists the ones to get wrong on purpose.
async function answerAll(page, { wrong = [], shotAt = -1, shotName = "" } = {}) {
  for (let i = 0; ; i++) {
    const play = page.getByTestId("school-play");
    if (!(await play.count())) break;
    const q = await page.getByTestId("school-question").innerText().catch(() => null);
    if (q === null) break;
    const progress = await page.getByTestId("school-progress").innerText();
    const right = rightText(q);
    const opts = page.getByTestId("school-option");
    const texts = (await opts.allInnerTexts()).map((t) => t.replace(/^[ABCD]\s*/, "").trim());
    let pick = texts.indexOf(right);
    assert.ok(pick >= 0, `right answer shown for: ${q}`);
    if (wrong.includes(i)) pick = (pick + 1) % 4;
    if (i === shotAt) { await page.getByTestId("school-option").nth(pick).evaluate((n) => n.style.outline = "none"); await shot(page, shotName); }
    await tap(opts.nth(pick));
    await page.waitForFunction((p) => { const el = document.querySelector('[data-testid="school-progress"]'); return !el || el.innerText !== p; }, progress, { timeout: 15000 });
  }
  await page.getByTestId("school-result").waitFor({ timeout: 15000 });
}

test("a parent adds a child; today's set, a challenge from a shared code, the weekly contest and the leaderboard", async () => {
  const srv = await realServer();
  const { context, page, errors } = await open(srv, "/?school=1");
  try {
    // No children yet: the form opens, and Add needs the parent's consent.
    await page.getByTestId("school-kid-form").waitFor();
    await page.getByTestId("school-kid-name").fill("Aarav");
    await tap(page.getByTestId("school-class-4"));
    await page.getByTestId("school-kid-school").fill("Kendriya Vidyalaya No. 1");
    await page.getByTestId("school-kid-city").fill("Jaipur");
    await page.getByTestId("school-kid-state").fill("Rajasthan");
    await tap(page.getByTestId("school-kid-boards"));
    assert.equal(await page.getByTestId("school-kid-save").isDisabled(), true, "no adding without consent");
    await tap(page.getByTestId("school-kid-consent"));
    await shot(page, "school-1-add-child");
    await tap(page.getByTestId("school-kid-save"));
    await page.getByTestId("school-home").waitFor();
    await page.getByTestId("school-today-play").waitFor();
    assert.equal(srv.SchoolKid.rows.length, 1);
    assert.ok(srv.SchoolKid.rows[0].consentAt);
    await shot(page, "school-2-child-page");

    // Today's set: 9 right, 1 wrong.
    await tap(page.getByTestId("school-today-play"));
    await page.getByTestId("school-play").waitFor();
    await answerAll(page, { wrong: [3], shotAt: 0, shotName: "school-3-question" });
    assert.equal(await page.getByTestId("school-score").innerText(), "9/10");
    assert.match(await page.getByTestId("school-new-badges").innerText(), /First steps/);
    assert.equal(await page.getByTestId("school-answer").count(), 10);
    await shot(page, "school-4-result");
    await tap(page.getByTestId("school-back-home"));
    await page.waitForFunction(() => /Done: 9 of 10/.test(document.querySelector('[data-testid="school-today"]').innerText));

    // A maths challenge: play it, and the code is there to share.
    await tap(page.getByTestId("school-challenge-maths"));
    await page.getByTestId("school-play").waitFor();
    await answerAll(page, { wrong: [0, 1] });
    const code = (await page.getByTestId("school-challenge-code").innerText()).match(/\b[A-Z2-9]{6}\b/)[0];
    await shot(page, "school-5-challenge-code");
    assert.deepEqual(errors, []);
    await context.close();

    // A brother is added, and opens the shared link.
    await srv.qc.addKid({ _id: oid(777) }, { name: "Kabir", classLevel: 5, city: "Jaipur", state: "Rajasthan", leaderboard: true, consent: true });
    const two = await open(srv, `/?school=${code}`);
    try {
      await two.page.getByTestId("school-pending-code").waitFor();
      await tap(two.page.getByTestId("school-kid").filter({ hasText: "Kabir" }));
      await tap(two.page.getByTestId("school-join-play"));
      await two.page.getByTestId("school-play").waitFor();
      await answerAll(two.page);
      assert.equal(await two.page.getByTestId("school-score").innerText(), "10/10");
      assert.match(await two.page.getByTestId("school-new-badges").innerText(), /Challenge winner/);
      await tap(two.page.getByTestId("school-back-home"));
      await two.page.getByTestId("school-code-input").fill(code);
      await tap(two.page.getByTestId("school-code-result"));
      await two.page.getByTestId("school-vs").waitFor();
      assert.match(await two.page.getByTestId("school-vs").innerText(), /Aarav[\s\S]*8\/10[\s\S]*Kabir \(you\) 🏆[\s\S]*10\/10/);
      await shot(two.page, "school-6-challenge-result");
      await tap(two.page.getByRole("button", { name: "Back" }).first());

      // The weekly contest, with its clock.
      await two.page.getByTestId("school-weekly-play").waitFor();
      await tap(two.page.getByTestId("school-weekly-play"));
      await two.page.getByTestId("school-clock").waitFor();
      assert.match(await two.page.getByTestId("school-progress").innerText(), /1 of 15/);
      await shot(two.page, "school-7-weekly");
      await answerAll(two.page, { wrong: [5] });
      assert.equal(await two.page.getByTestId("school-score").innerText(), "14/15");
      await tap(two.page.getByTestId("school-back-home"));
      await tap(two.page.getByTestId("school-open-leaders"));
      await two.page.getByTestId("school-leader").first().waitFor();
      assert.match(await two.page.getByTestId("school-leader").first().innerText(), /Kabir \(you\)[\s\S]*Class 5 · Jaipur[\s\S]*14/);
      await shot(two.page, "school-8-leaderboard");
      assert.deepEqual(two.errors, []);
    } finally { await two.context.close(); }
  } finally {
    srv.server.close();
  }
});

test("the Question Centre opens from Me in Helloo", async () => {
  const srv = await realServer();
  const { context, page, errors } = await open(srv, "/?school=1");
  try {
    await page.getByTestId("school-kid-form").waitFor();
    // Cancel with no children leaves the Question Centre for Helloo.
    await tap(page.getByRole("button", { name: "Cancel" }));
    await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 15000 });
    await tap(page.getByRole("button", { name: "Me: profile, price and settings" }));
    await tap(page.getByText("GLOOBAL School", { exact: true }));
    await page.getByTestId("school-kid-form").waitFor();
    assert.deepEqual(errors, []);
  } finally { await context.close(); srv.server.close(); }
});
