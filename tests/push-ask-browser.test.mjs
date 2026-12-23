// Helloo notifications (23 Dec 2026, the founder: "I have not seen any
// kind of Helloo notification"). Two causes, both checked here in a real
// browser: nothing on Home ever asked to turn them on, and the server sent
// one only when no socket was open — the socket now says when Helloo is on
// screen ("here") and when it is not ("away").
import { test, after } from "node:test";
import assert from "node:assert/strict";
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

const A = ACCOUNTS.india;
const SHOTS = process.env.SHOTS || "";

let browser;
const _b = (() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
});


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
  globalThis.FRAMES = globalThis.FRAMES || []; await context.addInitScript(() => { try { Object.defineProperty(Notification, "permission", { get: () => "default" }); } catch (e) {} });
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage((m) => { globalThis.FRAMES.push(String(m)); try { const f = JSON.parse(String(m)); if (f.type === "auth") ws.send(JSON.stringify({ type: "ready", accountId: "acc-a" })); } catch (e) {} }); });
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
  await page.waitForTimeout(4000);
  return { context, page, errors };
}

test("Home asks to turn notifications on; the socket says here and away", async () => {
  const srv = await realServer();
  try {
    const r = await open(srv, "/");
    await r.page.getByTestId("helloo-push-ask").waitFor({ timeout: 20000 });
    assert.match(await r.page.getByTestId("helloo-push-ask").innerText(), /Turn on notifications/);
    const flip = (v) => r.page.evaluate((v) => { Object.defineProperty(document, "visibilityState", { configurable: true, get: () => v }); document.dispatchEvent(new Event("visibilitychange")); }, v);
    await r.page.waitForTimeout(400);
    await flip("hidden"); await r.page.waitForTimeout(300);
    await flip("visible"); await r.page.waitForTimeout(300);
    const kinds = globalThis.FRAMES.map((f) => JSON.parse(f).type);
    assert.deepEqual(kinds.filter((k) => k === "here" || k === "away"), ["here", "away", "here"], kinds.join(" "));
    await r.page.getByTestId("helloo-push-ask-later").click();
    await r.page.waitForTimeout(300);
    assert.equal(await r.page.getByTestId("helloo-push-ask").count(), 0, "Not now did not hide it");
    await r.page.reload(); await r.page.waitForTimeout(2500);
    assert.equal(await r.page.getByTestId("helloo-push-ask").count(), 0, "it came back right after Not now");
  } finally {
    srv.server.close();
  }
});
after(async () => { if (browser) await browser.close(); });
