// Helloo's sign-in with fingerprint / face only (30 Dec 2026), in a real
// browser: Helloo as built against a stand-in for GLOOBAL's
// /api/passkey/signin routes (server lib/passkeySignin.js, tested with real
// WebAuthn answers in gloobalv3 tests/passkey-signin.test.mjs).
//   - Number → the fingerprint asks by itself → signed in. No PIN screen.
//   - Fingerprint not turned on yet: "Turn on fingerprint in GLOOBAL first",
//     and the button opens GLOOBAL's Security (?open=security).
//   - A dismissed prompt: said in words; one tap on the fingerprint tries again.
//
//   node --test tests/fingerprint-signin-browser.test.mjs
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

async function open({ passkey = true, cancelFirst = false } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: Number(process.env.VW) || 360, height: Number(process.env.VH) || 780 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  const s = { calls: [], logins: 0 };
  await context.route(`${API_ORIGIN}/api/passkey/signin/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    let body = {}; try { body = route.request().postDataJSON() || {}; } catch (e) { /* none */ }
    s.calls.push({ path: p, body });
    const j = (o, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(o) });
    if (p.endsWith("/options")) {
      if (!passkey) return j({ code: "no_passkey", message: "Fingerprint / face is not turned on for this GLOOBAL ID yet. Turn it on in GLOOBAL, then sign in here with it." }, 404);
      return j({ challenge: "Y2hhbGxlbmdl", allowCredentials: [{ id: "Y3JlZDE", type: "public-key", transports: ["internal"] }], userVerification: "required", rpId: "gloobalv3.netlify.app", timeout: 60000 });
    }
    const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 864e5 })).toString("base64url") + ".sig";
    return j({ message: "Signed in.", token, user: { symbolId: A.symbolId, accountId: "acc-a", fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency } });
  });
  await context.route(`${API_ORIGIN}/api/login`, (route) => { s.logins += 1; return route.fulfill({ status: 500, body: "{}" }); });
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
  await context.route("**/api/social/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: [], stories: [], people: [], tags: [] }) }));
  await context.route(`${ORIGIN}/**`, (route) => {
    let f = path.join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  await context.addInitScript(({ cancelFirst }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1"); localStorage.setItem("gloobal.hasRegistered.v1", "1");
    localStorage.setItem("helloo.signin.mode", "mobile"); localStorage.setItem("helloo.signin.country", "IN");
    // The phone's fingerprint, stood in for.
    const buf = (t) => new TextEncoder().encode(t).buffer;
    window.__asked = 0; window.__opened = [];
    window.open = (u) => { window.__opened.push(String(u)); return null; };
    if (!window.PublicKeyCredential) window.PublicKeyCredential = function PublicKeyCredential() {};
    Object.defineProperty(navigator, "credentials", { configurable: true, value: { get: async (o) => {
      window.__asked += 1; window.__rpId = o && o.publicKey && o.publicKey.rpId; window.__uv = o && o.publicKey && o.publicKey.userVerification;
      if (cancelFirst && window.__asked === 1) { const e = new Error("The operation either timed out or was not allowed."); e.name = "NotAllowedError"; throw e; }
      return { id: "cred1", rawId: buf("cred1"), type: "public-key", getClientExtensionResults: () => ({}), response: { clientDataJSON: buf("{}"), authenticatorData: buf("a"), signature: buf("s"), userHandle: null } };
    } } });
  }, { cancelFirst });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-signin").first().waitFor({ timeout: 25000 });
  for (const d of "9800000001") await page.getByRole("button", { name: `Digit ${d}`, exact: true }).click();
  await page.getByText("Next, your fingerprint or face").waitFor();
  assert.equal(await page.getByText("Next, your PIN").count(), 0);
  await shot(page, "finger-0-number");
  await page.getByTestId("gloobal-phone-go").click();
  return { context, page, errors, s };
}

test("number, then the fingerprint asks by itself, then Helloo — no PIN screen", async () => {
  const { context, page, errors, s } = await open();
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  assert.equal(await page.evaluate(() => window.__asked), 1, "asked once, with no tap");
  assert.equal(await page.evaluate(() => window.__rpId), "gloobalv3.netlify.app", "GLOOBAL's passkey");
  assert.equal(await page.evaluate(() => window.__uv), "required");
  const verify = s.calls.find((c) => c.path.endsWith("/verify"));
  assert.equal(verify.body.identifier, "+919800000001");
  assert.equal(verify.body.app, "helloo");
  assert.equal(verify.body.response.id, "cred1");
  assert.equal(s.logins, 0, "no PIN sign-in");
  assert.equal(await page.getByText("Enter your PIN").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("fingerprint not turned on yet: sent to GLOOBAL's Security to turn it on — never a PIN", async () => {
  const { context, page, errors } = await open({ passkey: false });
  await page.getByTestId("helloo-finger-error").waitFor({ timeout: 15000 });
  assert.match(await page.getByTestId("helloo-finger-error").textContent(), /Turn on fingerprint in GLOOBAL first.*Profile → Security & App Lock → Fingerprint \/ Face ID → Turn on/);
  await shot(page, "finger-1-turn-on");
  await page.getByTestId("helloo-finger-gloobal").locator("button").click();
  assert.deepEqual(await page.evaluate(() => window.__opened), ["https://gloobalv3.netlify.app/?open=security"]);
  assert.equal(await page.evaluate(() => window.__asked), 0, "no prompt for a phone with nothing to answer");
  assert.equal(await page.getByText("Enter your PIN").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("a dismissed prompt is said in words; one tap on the fingerprint signs in", async () => {
  const { context, page, errors } = await open({ cancelFirst: true });
  await page.getByTestId("helloo-finger-error").waitFor({ timeout: 15000 });
  assert.match(await page.getByTestId("helloo-finger-error").textContent(), /Not finished/);
  await page.waitForFunction(() => { const b = document.querySelector('[data-testid="helloo-finger-go"]'); return b && !b.disabled; });
  await shot(page, "finger-2-cancelled");
  await page.getByTestId("helloo-finger-go").click();
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  assert.equal(await page.evaluate(() => window.__asked), 2);
  assert.deepEqual(errors, []);
  await context.close();
});
