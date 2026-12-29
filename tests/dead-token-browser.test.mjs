// 29 Dec 2026: Helloo on the founder's phone said "signed out, sign in
// again" at every opening for days. Render's log: the same sign-in from
// 22 Dec, ended by a PIN change on the 24th, refused on the 25th, 26th, 27th
// and 29th — signing out removed it, and the next opening put it back
// (Helloo moved a sign-in from its old storage name whenever the new name
// was empty, which is exactly what signing out leaves).
//
// Here: a refused sign-in sits under the old name and is written there again
// before every opening (the worst case: an old copy of the app keeps putting
// it back). It is refused once, and never sent again — not from the old
// name, not when written straight back under the new one. A real new
// sign-in still opens Helloo.
//
//   node --test tests/dead-token-browser.test.mjs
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
const { installApi, ACCOUNTS, API_ORIGIN } = harness;
const { chromium } = createRequire(path.join(GLOOBAL, "package.json"))("playwright");
const A = ACCOUNTS.india;
const SHOTS = process.env.SHOTS || "";
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

let browser;
before(() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
});
after(async () => { if (browser) await browser.close(); });

const tok = (iat) => Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat, exp: iat + 90 * 864e5 })).toString("base64url") + ".sig";
const DEAD = tok(Date.now() - 7 * 864e5);
const FRESH = tok(Date.now() - 60000);
const sessionOf = (token) => ({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency, accountId: "acc-a" }, phoneNumber: A.mobileNumber, token, savedAt: Date.now(), loggedInAt: new Date().toISOString(), biometricEnrolled: false });

async function open() {
  browser = browser || await chromium.launch();
  const size = { width: 360, height: 780 };
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: size, screen: size, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  const sent = { dead: [], fresh: [] };
  context.on("request", (r) => {
    const auth = r.headers().authorization || "";
    if (auth === `Bearer ${DEAD}`) sent.dead.push(new URL(r.url()).pathname);
    if (auth === `Bearer ${FRESH}`) sent.fresh.push(new URL(r.url()).pathname);
  });
  await context.route(`${API_ORIGIN}/api/helloo/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    // The server's answer to a sign-in a PIN change ended before 4f3666c recorded why.
    if ((route.request().headers().authorization || "") === `Bearer ${DEAD}`) return route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ success: false, reason: "revoked", code: "auth_token_invalid", message: "Sign in to continue." }) });
    const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }] });
    if (p === "/api/helloo/chats") return j({ chats: [] });
    if (p === "/api/helloo/calls") return j({ calls: [] });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    return j({ asks: [], prices: {}, blocked: [], invites: [], contacts: [], shops: [], messages: [], more: false });
  });
  await context.route("**/api/social/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: [], stories: [], people: [], tags: [], items: [] }) }));
  await context.route(`${ORIGIN}/**`, (route) => {
    const u = new URL(route.request().url());
    let f = path.join(DIST, decodeURIComponent(u.pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  // Before EVERY opening: the refused sign-in is (back) under the old name.
  await context.addInitScript(({ session }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.session.v1", JSON.stringify(session));
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1");
    localStorage.setItem("gloobal.hasRegistered.v1", "1");
  }, { session: sessionOf(DEAD) });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  return { context, page, errors, sent };
}

test("a refused sign-in is refused once, then never sent again — from the old name or put straight back under the new one", async () => {
  const { context, page, errors, sent } = await open();
  await page.goto(ORIGIN + "/");
  await page.getByText(/Sign in again\./).waitFor({ timeout: 25000 });
  assert.ok(sent.dead.length >= 1, "the first opening tried it (and was refused)");
  const stored = await page.evaluate(() => ({ v1: localStorage.getItem("gloobal.session.v1"), dead: Number(localStorage.getItem("gloobal.deadTokenIat")) }));
  assert.equal(stored.v1, null, "the old name is emptied");
  assert.ok(stored.dead > 0, "the refused token is remembered as dead");

  // Opened again: the old copy has written it back under the old name.
  sent.dead.length = 0;
  await page.reload();
  await page.waitForTimeout(4000);
  assert.deepEqual(sent.dead, [], "the old name's sign-in was not moved back");
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem("helloo.session.v2") || "null")?.token || null), null);

  // Something writes it straight back under Helloo's own name.
  await page.evaluate((s) => localStorage.setItem("helloo.session.v2", JSON.stringify(s)), sessionOf(DEAD));
  await page.reload();
  await page.waitForTimeout(4000);
  assert.deepEqual(sent.dead, [], "a refused token written back under the new name is not sent either");

  // A real new sign-in (issued later) still opens Helloo.
  await page.evaluate((s) => localStorage.setItem("helloo.session.v2", JSON.stringify(s)), sessionOf(FRESH));
  await page.reload();
  await page.waitForFunction(() => true);
  for (let i = 0; i < 40 && !sent.fresh.includes("/api/helloo/chats"); i++) await page.waitForTimeout(250);
  assert.ok(sent.fresh.includes("/api/helloo/chats"), "a new sign-in is used");
  assert.deepEqual(sent.dead, []);
  assert.doesNotMatch(await page.locator("body").innerText(), /Sign in again\./);
  assert.deepEqual(errors, []);
  await context.close();
});
