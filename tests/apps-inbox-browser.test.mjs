// Apps on Helloo (18 Dec 2026, the founder: apps can reach people on Helloo
// only because they allowed it; an app that wants attention for an offer
// pays them for it). Helloo's real screens against GLOOBAL's REAL server
// code for it (server/lib/toolMessages.js and signInWithGloobal.js, on
// in-memory models, mounted in Express): an app's server sends a needed
// message, the maker sends an offer with the PIN, and the person sees the
// Apps row, opens the app, reads the offer and is paid, stops the app, and
// reports one. The payment itself (Ads & Earn, lib/ads.js) is stood in for
// here; GLOOBAL's server/tests/tool-messages-db.test.mjs pays for real.
//
//   node --test tests/apps-inbox-browser.test.mjs
//   SHOTS=/some/folder node --test tests/apps-inbox-browser.test.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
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
const { createSignInWithGloobal, sha256 } = greq("./server/lib/signInWithGloobal.js");
const { createToolMessages } = greq("./server/lib/toolMessages.js");
const A = ACCOUNTS.india;
const SHOTS = process.env.SHOTS || "";

let browser;
before(() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
});
after(async () => { if (browser) await browser.close(); });

const b64u = (b) => Buffer.from(b).toString("base64url");

// GLOOBAL's real code for apps, with an app, its maker and Asha signed in.
async function realServer() {
  const m = { ToolApp: fakeModel(), ToolGrant: fakeModel(), ToolAuth: fakeModel(), ToolToken: fakeModel(), SigningKey: fakeModel(), ToolSubject: fakeModel({ unique: [["clientId", "userId"], ["clientId", "symbols"]] }), ToolMessage: fakeModel(), AdCampaign: fakeModel(), AdView: fakeModel(), User: fakeModel() };
  const maker = await m.User.create({ fullName: "Ravi Kumar" });
  const asha = await m.User.create({ fullName: A.fullName });
  const sig = createSignInWithGloobal({ ...m, secret: "s", issuer: API_ORIGIN, personCheckedUntil: async () => new Date(Date.now() + 60000) });
  const msgs = createToolMessages({ ...m, hashSecret: sha256, checkPin: async (u, pin) => pin === "135791", currencyOf: async () => "INR" });
  const { app, clientSecret } = await sig.makeApp(maker._id, { name: "Daily Quiz", homeUrl: "https://quiz.example", redirectUris: ["https://quiz.example/cb"] });
  const verifier = b64u(crypto.randomBytes(40));
  const r = await sig.authorize({ response_type: "code", client_id: app.clientId, redirect_uri: "https://quiz.example/cb", scope: "openid", code_challenge: b64u(crypto.createHash("sha256").update(verifier).digest()), code_challenge_method: "S256" });
  await sig.allow(asha._id, new URL(r.redirect).searchParams.get("signin"), [], { needed: true, offers: true });
  const id = await sig.subjectFor(asha._id, app.clientId);
  const ex = express();
  ex.use(express.json());
  ex.use("/api", (req, res, next) => { res.set("Access-Control-Allow-Origin", req.get("origin") || "*"); res.set("Access-Control-Allow-Headers", "Authorization, Content-Type"); if (req.method === "OPTIONS") return res.status(204).end(); return next(); });
  msgs.mount(ex, (req, res, next) => { req.authUser = { _id: asha._id }; next(); });
  const server = await new Promise((ok) => { const s = ex.listen(0, "127.0.0.1", () => ok(s)); });
  return { m, sig, msgs, app, clientSecret, maker, asha, id, server, base: `http://127.0.0.1:${server.address().port}` };
}

async function open(srv, { path: at = "/", height = 780 } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height }, serviceWorkers: "block", locale: "en-GB", deviceScaleFactor: SHOTS ? 2 : 1 });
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
  // The apps' paths go to GLOOBAL's real code.
  const calls = [];
  await context.route(`${API_ORIGIN}/api/tools/**`, async (route) => {
    const req = route.request(); const url = new URL(req.url());
    calls.push(`${req.method()} ${url.pathname}`);
    const res = await fetch(srv.base + url.pathname + url.search, { method: req.method(), headers: { "content-type": "application/json" }, body: ["GET", "HEAD"].includes(req.method()) ? undefined : req.postDataBuffer() });
    return route.fulfill({ status: res.status, contentType: "application/json", body: Buffer.from(await res.arrayBuffer()) });
  });
  // Ads & Earn's start and claim, stood in for: started now, paid after the seconds.
  const paid = [];
  await context.route(`${API_ORIGIN}/api/ads/**`, (route) => {
    const url = new URL(route.request().url());
    const id = url.pathname.split("/")[3];
    const j = (status, o) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(o) });
    if (url.pathname.endsWith("/start")) return j(200, { success: true, seconds: 5, price: 0.5, currency: "INR" });
    if (url.pathname.endsWith("/claim")) { paid.push(id); const v = srv.m.AdView; return v.create({ campaign: id, viewer: srv.asha._id, status: "paid", amount: 0.5 }).then(() => j(200, { success: true, paid: true, amount: 0.5, currency: "INR" })); }
    return j(404, { success: false });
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
  await page.goto(ORIGIN + at);
  // A link opens straight onto its screen, over the tabs.
  if (at === "/") await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  else await page.waitForSelector("#root *", { timeout: 20000 });
  return { context, page, errors, calls, paid };
}
const tap = async (loc) => { await loc.waitFor({ timeout: 15000 }); await loc.evaluate((n) => n.click()); };

test("an app's message and offer: the Apps row, the app's page, reading the offer pays, stop, and report", async () => {
  const srv = await realServer();
  try {
    // The app's server writes; the maker sends an offer with the PIN.
    const from = await srv.msgs.appFrom({ id: srv.app.clientId, secret: srv.clientSecret });
    await srv.msgs.sendNeeded(from, { to: srv.id.sub, title: "Your quiz result", body: "You got 8 of 10 today. Tomorrow's quiz opens at 7.", link: "https://quiz.example/r/1" });
    await srv.msgs.sendOffer({ _id: srv.maker._id }, srv.app.clientId, { title: "20% off Premium this week", text: "Every quiz, no ads, a fifth off until Sunday.", link: "https://quiz.example/offer", budget: 10, pin: "135791" });

    const { context, page, errors, calls, paid } = await open(srv);
    try {
      await page.getByTestId("helloo-apps-row").waitFor({ timeout: 15000 });
      assert.equal(await page.getByTestId("helloo-apps-unread").innerText(), "2");
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/apps-1-chats.png` });
      await tap(page.getByTestId("helloo-apps-row"));
      await page.getByTestId("helloo-app").waitFor();
      assert.match(await page.getByTestId("helloo-app").innerText(), /Daily Quiz[\s\S]*Offer[\s\S]*20% off/);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/apps-2-list.png` });
      await tap(page.getByTestId("helloo-app"));
      await page.getByTestId("helloo-app-thread").getByTestId("helloo-app-message").first().waitFor();
      assert.equal(await page.getByTestId("helloo-app-message").count(), 2);
      assert.equal(await page.getByTestId("helloo-app-needed").getAttribute("aria-checked"), "true");
      assert.equal(await page.getByTestId("helloo-app-offers").getAttribute("aria-checked"), "true");
      // Opening it read them.
      assert.equal((await srv.msgs.inbox(srv.asha._id)).unread, 0);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/apps-3-thread.png` });

      // Read the offer: five seconds, then paid.
      await tap(page.getByTestId("helloo-app-offer-read"));
      await page.getByTestId("helloo-app-offer-left").waitFor();
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/apps-4-reading.png` });
      await page.getByTestId("helloo-app-offer-paid").waitFor({ timeout: 15000 });
      assert.match(await page.getByTestId("helloo-app-offer-paid").innerText(), /paid to you for reading/);
      assert.equal(paid.length, 1);
      if (SHOTS) await page.screenshot({ path: `${SHOTS}/apps-5-paid.png` });

      // Turn offers off, then stop everything.
      await tap(page.getByTestId("helloo-app-offers"));
      await page.waitForFunction(() => document.querySelector('[data-testid="helloo-app-offers"]')?.getAttribute("aria-checked") === "false");
      assert.equal(srv.m.ToolGrant.rows[0].messages.offers, false);
      await tap(page.getByTestId("helloo-app-stop"));
      await page.waitForFunction(() => document.querySelector('[data-testid="helloo-app-needed"]')?.getAttribute("aria-checked") === "false");
      await assert.rejects(() => srv.msgs.sendNeeded(from, { to: srv.id.sub, title: "Again" }), (e) => e.code === "not_allowed");

      // Report the first message: two taps.
      await tap(page.getByTestId("helloo-app-report").first());
      assert.match(await page.getByTestId("helloo-app-report").first().innerText(), /Tap again/);
      await tap(page.getByTestId("helloo-app-report").first());
      await page.waitForFunction(() => /Reported/.test(document.querySelector('[data-testid="helloo-app-message"]')?.innerText || ""));
      assert.equal(srv.m.ToolApp.rows[0].reports, 1);
      assert.ok(calls.some((c) => c.startsWith("POST /api/tools/messages/")));
      assert.deepEqual(errors, []);
    } finally { await context.close(); }
  } finally { srv.server.close(); }
});

test("a notification's link (?apps=<app>) opens that app's page; with no app messages, there is no Apps row", async () => {
  const srv = await realServer();
  try {
    const { context, page } = await open(srv);
    try {
      await page.waitForTimeout(1500);
      assert.equal(await page.getByTestId("helloo-apps-row").count(), 0, "nothing until an app writes");
    } finally { await context.close(); }
    const from = await srv.msgs.appFrom({ id: srv.app.clientId, secret: srv.clientSecret });
    await srv.msgs.sendNeeded(from, { to: srv.id.symbols, title: "Your streak: 5 days" });
    const second = await open(srv, { path: `/?apps=${srv.app.clientId}` });
    try {
      await second.page.getByTestId("helloo-app-thread").getByTestId("helloo-app-message").waitFor({ timeout: 15000 });
      assert.match(await second.page.getByTestId("helloo-app-message").innerText(), /Your streak: 5 days/);
    } finally { await second.context.close(); }
  } finally { srv.server.close(); }
});

test("the Apps screens fit a small phone (320x568)", async () => {
  const srv = await realServer();
  try {
    const from = await srv.msgs.appFrom({ id: srv.app.clientId, secret: srv.clientSecret });
    await srv.msgs.sendNeeded(from, { to: srv.id.sub, title: "A long title that keeps going to see how it wraps on a small phone", body: "x ".repeat(200) });
    await srv.msgs.sendOffer({ _id: srv.maker._id }, srv.app.clientId, { title: "Offer", text: "Details", budget: 10, pin: "135791" });
    const { context, page } = await open(srv, { path: `/?apps=${srv.app.clientId}` });
    try {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.getByTestId("helloo-app-offer-read").waitFor({ timeout: 15000 });
      const wide = await page.evaluate(() => document.scrollingElement.scrollWidth);
      assert.ok(wide <= 321, `scrolls sideways (${wide})`);
      const off = await page.evaluate(() => [...document.querySelectorAll('[data-testid="helloo-app-thread"] button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width && (r.left < -0.5 || r.right > 320.5)).length);
      assert.equal(off, 0);
    } finally { await context.close(); }
  } finally { srv.server.close(); }
});
