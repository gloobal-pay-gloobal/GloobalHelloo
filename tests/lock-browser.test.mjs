// The lock screen, in a real browser (14 Dec 2026): Helloo as built
// (gloobal-helloo-preview/dist) against a fake server.
//   - Back after more than five minutes: "Hi <name>", the fingerprint circle
//     and Helloo's name — and the check starts with no tap. A phone with no
//     fingerprint goes straight to the PIN pad; the right PIN opens Helloo.
//   - A check that never answers (the stuck "Checking…" the founder saw on
//     another phone): "Use PIN" still works, and opens Helloo.
//
//   node --test tests/lock-browser.test.mjs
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

// hangingFingerprint: this phone has a fingerprint set up for GLOOBAL, but
// the check never answers.
const IPHONE_UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1";
const ANDROID_UA = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
async function openLocked({ hangingFingerprint = false, userAgent, size = { width: 360, height: 780 } } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: size, screen: size, ...(userAgent ? { userAgent } : {}), serviceWorkers: "block", locale: "en-GB" });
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
  await context.route("**/api/social/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: [], stories: [], people: [], tags: [], items: [] }) }));
  // The fingerprint check's first step never comes back.
  if (hangingFingerprint) await context.route(`${API_ORIGIN}/api/passkey/**`, () => {});
  await context.route(`${ORIGIN}/**`, (route) => {
    const u = new URL(route.request().url());
    let f = path.join(DIST, decodeURIComponent(u.pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 90 * 864e5 })).toString("base64url") + ".sig";
  await context.addInitScript(({ A, token, hangingFingerprint }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency, accountId: "acc-a" }, phoneNumber: A.mobileNumber, token, savedAt: Date.now(), loggedInAt: new Date().toISOString(), biometricEnrolled: hangingFingerprint }));
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1");
    localStorage.setItem("gloobal.hasRegistered.v1", "1");
    // Last seen ten minutes ago: past the five-minute grace.
    if (!sessionStorage.getItem("lock-test-opened")) { sessionStorage.setItem("lock-test-opened", "1"); localStorage.setItem("gloobal:lastAway:v1", String(Date.now() - 10 * 60 * 1000)); }
    if (hangingFingerprint && window.PublicKeyCredential) window.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable = () => Promise.resolve(true);
  }, { A, token, hangingFingerprint });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-locked").waitFor({ timeout: 20000 });
  return { context, page, errors };
}
async function enterPin(page) {
  const pad = page.getByRole("dialog", { name: "Confirm with your PIN" });
  await pad.waitFor({ timeout: 10000 });
  for (const d of A.pin) await pad.getByRole("button", { name: `Digit ${d}`, exact: true }).click();
}

test("locked: Helloo and your name across the top, the circle; no tap needed — the PIN pad opens by itself", async () => {
  const { context, page, errors } = await openLocked();
  const lock = page.getByTestId("helloo-locked");
  const first = A.fullName.split(" ")[0];
  assert.equal(await page.getByTestId("helloo-lock-name").innerText(), first);
  assert.match(await page.getByTestId("helloo-lock-header").innerText(), new RegExp(`${first}$`));
  // One line across the top: Helloo, then your name beside it.
  const [wm, nm] = await Promise.all(["helloo-lock-wordmark", "helloo-lock-name"].map((id) => page.getByTestId(id).boundingBox()));
  assert.ok(nm.x > wm.x + wm.width - 2 && Math.abs((nm.y + nm.height) - (wm.y + wm.height)) < 12, "the name sits beside Helloo");
  assert.equal(await page.getByTestId("helloo-lock-wordmark").count(), 1);
  assert.doesNotMatch(await lock.innerText(), /Touch to open/);
  assert.equal(await page.getByTestId("helloo-use-pin").innerText(), "Use PIN");
  assert.equal(await page.getByTestId("helloo-lock-signout").innerText(), "Sign out");
  // No fingerprint or face on this phone: a lock, not a fingerprint.
  assert.equal(await page.getByTestId("helloo-locked").getAttribute("data-kind"), "pin");
  assert.equal(await page.getByTestId("helloo-lock-mark-frame").count(), 0, "no face corners without a face or finger");
  // Nothing tapped: this phone has no fingerprint, so the PIN pad is up.
  await page.getByRole("dialog", { name: "Confirm with your PIN" }).waitFor({ timeout: 10000 });
  await shot(page, "2-pin");
  await enterPin(page);
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 10000 });
  assert.equal(await page.getByTestId("helloo-locked").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("a fingerprint check that never answers: Use PIN still opens Helloo", async () => {
  const { context, page, errors } = await openLocked({ hangingFingerprint: true, userAgent: ANDROID_UA });
  assert.equal(await page.getByTestId("helloo-locked").getAttribute("data-kind"), "finger");
  await page.waitForTimeout(600);
  assert.equal(await page.getByTestId("helloo-locked").getAttribute("data-state"), "checking");
  assert.equal(await page.getByTestId("helloo-lock-mark-arc").count(), 1);
  assert.match(await page.getByTestId("helloo-lock-note").innerText(), /Checking it's you/);
  assert.equal(await page.getByTestId("helloo-lock-mark-frame").count(), 1, "fingerprint inside the face corners");
  await shot(page, "1-checking");
  await page.getByTestId("helloo-use-pin").click();
  await enterPin(page);
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 10000 });
  assert.equal(await page.getByTestId("helloo-locked").count(), 0);
  // And no PIN pad comes back over the open app.
  await page.waitForTimeout(500);
  assert.equal(await page.getByRole("dialog", { name: "Confirm with your PIN" }).count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("the PIN pad closed without a PIN: it says so, and the circle tries again", async () => {
  const { context, page, errors } = await openLocked();
  const pad = page.getByRole("dialog", { name: "Confirm with your PIN" });
  await pad.waitFor({ timeout: 10000 });
  await page.goBack();
  await pad.waitFor({ state: "detached", timeout: 5000 });
  const lock = page.getByTestId("helloo-locked");
  assert.equal(await lock.getAttribute("data-state"), "failed");
  assert.match(await page.getByTestId("helloo-lock-note").innerText(), /didn't work.*PIN/);
  await shot(page, "3-failed");
  await page.getByTestId("helloo-lock-mark-button").click();
  await enterPin(page);
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 10000 });
  assert.deepEqual(errors, []);
  await context.close();
});

test("an iPhone with Face ID: fingerprint inside the face corners, \"Look at your phone\" under it", async () => {
  const { context, page, errors } = await openLocked({ hangingFingerprint: true, userAgent: IPHONE_UA, size: { width: 390, height: 844 } });
  await page.waitForTimeout(600);
  assert.equal(await page.getByTestId("helloo-locked").getAttribute("data-kind"), "face");
  assert.equal(await page.getByTestId("helloo-locked").getAttribute("data-state"), "checking");
  assert.match(await page.getByTestId("helloo-lock-note").innerText(), /Look at your phone/);
  assert.equal(await page.getByTestId("helloo-lock-mark-frame").count(), 1, "fingerprint inside the face corners");
  await shot(page, "4-face");
  assert.deepEqual(errors, []);
  await context.close();
});

test("an iPhone SE (Touch ID): the fingerprint", async () => {
  const { context, page } = await openLocked({ hangingFingerprint: true, userAgent: IPHONE_UA, size: { width: 375, height: 667 } });
  await page.waitForTimeout(400);
  assert.equal(await page.getByTestId("helloo-locked").getAttribute("data-kind"), "finger");
  await context.close();
});
