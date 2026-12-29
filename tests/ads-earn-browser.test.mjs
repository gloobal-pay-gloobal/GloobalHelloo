// Ads & Earn's safety rules on the phone (29 Dec 2026), in a real browser:
// Helloo as built (gloobal-helloo-preview/dist) against a stand-in for
// GLOOBAL's /api/ads routes (server lib/ads.js, tested on its own in gloobalv3
// tests/ads-earn.test.mjs).
//   - The level and how far the next one is; what ads paid this week stays
//     in GLOOBAL for 7 days.
//   - Past 30 a day: "Check it's you" — the fingerprint, asked for Ads
//     (for: "ads"), then ads again.
//   - A second ad can't start while one is playing: said in words.
//
//   node --test tests/ads-earn-browser.test.mjs
//   SHOTS=/some/folder node --test tests/ads-earn-browser.test.mjs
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
const { installApi, ACCOUNTS, API_ORIGIN } = await import(pathToFileURL(path.join(GLOOBAL, "tests", "browser-harness.mjs")).href);
const { chromium } = createRequire(path.join(GLOOBAL, "package.json"))("playwright");
const A = ACCOUNTS.india;
const SHOTS = process.env.SHOTS || "";
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(450); await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); } };

let browser;
before(() => {
  if (!process.env.SKIP_BUILD) {
    execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
    execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
  }
});
after(async () => { if (browser) await browser.close(); });

const AD = { id: "ad1", title: "Masala chai, 2 for ₹30", seconds: 6, price: 0.5, media: { kind: "photo", url: "" }, advertiser: { accountId: "acc-chai", gloobalId: "GL-CHAI", name: "Chai Point", handle: "chai.point" } };

async function open({ count = 12, level = "known", checked = false, held = 4.5, playing = false } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: Number(process.env.VW) || 360, height: Number(process.env.VH) || 780 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  const caps = { new: 30, known: 120, trusted: 480 };
  const s = { count, checked, calls: [] };
  const today = () => {
    const levelCap = caps[level];
    const cap = s.checked ? levelCap : Math.min(levelCap, 30);
    return { count: s.count, cap, earned: s.count * 0.5, level, levelCap, checked: s.checked, needCheck: !s.checked && levelCap > 30 && s.count >= 30,
      next: level === "trusted" ? null : level === "known" ? { key: "trusted", cap: 480, needDays: 40, needPayees: 7 } : { key: "known", cap: 120, needDays: 0, needPayees: 3 } };
  };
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
  await context.route("**/api/social/**", (route) => {
    const p = new URL(route.request().url()).pathname;
    const body = p === "/api/social/pass" ? { success: true, pass: "vp1", expiresAt: new Date(Date.now() + 3e5).toISOString() } : { success: true, posts: [], stories: [], people: [], tags: [] };
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  await context.route(`${API_ORIGIN}/api/view-check/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    const body = route.request().postDataJSON ? (() => { try { return route.request().postDataJSON(); } catch (e) { return null; } })() : null;
    s.calls.push({ path: p, body });
    if (p.endsWith("/options")) return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, challenge: "Y2hhbGxlbmdl", allowCredentials: [], timeout: 60000, rpId: "helloo.test" }) });
    if (body && body.for === "ads") s.checked = true;
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, until: new Date(Date.now() + 3e5).toISOString() }) });
  });
  await context.route(`${API_ORIGIN}/api/ads/**`, (route) => {
    const u = new URL(route.request().url()); const p = u.pathname; const method = route.request().method();
    const j = (o, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(Object.assign({ success: status < 400 }, o)) });
    if (p === "/api/ads/me") return j({ currency: "INR", price: 0.5, topics: ["food"], allTopics: ["food", "phones"], priceMin: 0.1, priceMax: 7, today: today(), month: 31.5, held, holdDays: 7, rows: [] });
    if (p === "/api/ads/hashtags") return j({ tags: [] });
    if (p === "/api/ads/next") { const t = today(); if (t.count >= t.cap) return j({ ad: null, why: t.needCheck ? "check" : "cap", today: t }); return j({ ad: AD, today: t }); }
    if (p === "/api/ads/ad1/start" && method === "POST") {
      if (playing) return j({ code: "one_at_a_time", message: "Finish or skip the ad that is playing first." }, 409);
      return j({ seconds: 6 });
    }
    return j({});
  });
  await context.route(`${ORIGIN}/**`, (route) => {
    let f = path.join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 864e5 })).toString("base64url") + ".sig";
  await context.addInitScript(({ A, token }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency }, token }));
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1"); localStorage.setItem("gloobal.hasRegistered.v1", "1");
    // The phone's fingerprint, stood in for: a credential the server stand-in accepts.
    const buf = (t) => new TextEncoder().encode(t).buffer;
    if (!window.PublicKeyCredential) window.PublicKeyCredential = function PublicKeyCredential() {};
    Object.defineProperty(navigator, "credentials", { configurable: true, value: { get: async () => ({ id: "cred1", rawId: buf("cred1"), type: "public-key", getClientExtensionResults: () => ({}), response: { clientDataJSON: buf("{}"), authenticatorData: buf("a"), signature: buf("s"), userHandle: null } }) } });
  }, { A, token });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 25000 });
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL बाज़ार"]').click();
  await page.getByTestId("helloo-bazaar-earn").click();
  await page.getByTestId("ads-home").waitFor({ timeout: 15000 });
  return { context, page, errors, s };
}

test("the level, the next step, and what ads paid this week staying in GLOOBAL", async () => {
  const { context, page, errors } = await open();
  await page.getByTestId("ads-watch").waitFor({ timeout: 10000 });
  assert.equal((await page.getByTestId("ads-level").textContent()).trim(), "Known · up to 120 a day");
  assert.match(await page.getByTestId("ads-next-level").textContent(), /Pay 7 more people or shops and 40 more days on GLOOBAL to watch up to 480 a day\./);
  assert.match(await page.getByTestId("ads-held").textContent(), /4\.50.*stays in GLOOBAL for 7 days/);
  await shot(page, "ads-1-home");
  assert.deepEqual(errors, []);
  await context.close();
});

test("past 30 a day: Check it's you, the fingerprint asked for Ads, then ads again", async () => {
  const { context, page, errors, s } = await open({ count: 30 });
  await page.getByTestId("ads-check").waitFor({ timeout: 10000 });
  assert.match(await page.getByTestId("ads-home").textContent(), /You've watched 30 today\. Past 30, a quick fingerprint or face check every 20 minutes/);
  await shot(page, "ads-2-check");
  await page.getByTestId("ads-check-btn").locator("button").click();
  await page.getByTestId("ads-watch").waitFor({ timeout: 10000 });
  const verify = s.calls.find((c) => c.path.endsWith("/verify"));
  assert.ok(verify, "the fingerprint was checked");
  assert.equal(verify.body.for, "ads", "asked for Ads & Earn");
  assert.ok(verify.body.response && verify.body.response.id === "cred1");
  assert.equal(await page.getByTestId("ads-check").count(), 0);
  await shot(page, "ads-3-after-check");
  assert.deepEqual(errors, []);
  await context.close();
});

test("a second ad can't start while one is playing: said in words, and Back", async () => {
  const { context, page, errors } = await open({ playing: true });
  await page.getByTestId("ads-watch").click();
  await page.getByText("Finish or skip the ad that is playing first.").waitFor({ timeout: 10000 });
  assert.equal((await page.getByTestId("ads-watch-line").textContent()).trim(), "This ad didn't start");
  await shot(page, "ads-4-one-at-a-time");
  await page.getByRole("button", { name: "Back" }).last().click();
  await page.getByTestId("ads-home").waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test("a new account sees how to grow its daily number; nothing held, no held line", async () => {
  const { context, page, errors } = await open({ level: "new", held: 0, count: 3 });
  await page.getByTestId("ads-watch").waitFor({ timeout: 10000 });
  assert.equal((await page.getByTestId("ads-level").textContent()).trim(), "New · up to 30 a day");
  assert.match(await page.getByTestId("ads-next-level").textContent(), /^Pay 3 more people or shops to watch up to 120 a day\.$/);
  assert.equal(await page.getByTestId("ads-held").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});
