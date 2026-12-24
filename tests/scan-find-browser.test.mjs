// Helloo's scanner (24 Dec 2026): a scanned or gallery QR opens that person's
// chat; the button under the camera, which opened the dial pad, is now
// "Find someone": GLOOBAL's home search bar, no Coverage globe, by ID,
// mobile or shop name, and the people you talk to come up as you type.
import { test } from "node:test"; import assert from "node:assert/strict";
import fs from "node:fs"; import path from "node:path"; import { execFileSync } from "node:child_process";
import { createRequire } from "node:module"; import { pathToFileURL } from "node:url"; import os from "node:os";
const ROOT = path.join(path.dirname(new URL(import.meta.url).pathname), ".."), GLOOBAL = process.env.GLOOBAL_ROOT || path.join(ROOT, "..", "gloobalv3");
const PREVIEW = path.join(ROOT, "gloobal-helloo-preview"), DIST = path.join(PREVIEW, "dist"), ORIGIN = "https://helloo.test";
const { installApi, ACCOUNTS, API_ORIGIN } = await import(pathToFileURL(path.join(GLOOBAL, "tests", "browser-harness.mjs")).href);
const { chromium } = createRequire(path.join(GLOOBAL, "package.json"))("playwright");
const { encode } = await import(pathToFileURL(path.join(GLOOBAL, "gloobal-essentials-preview/node_modules/uqr/dist/index.mjs")).href);
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), "hfind-"));
{
  // The QR as a PNG, drawn here (no image library): 10 px a module.
  const zlib = await import("node:zlib");
  const m = encode("https://gloobalv3.netlify.app/u/777777777777", { ecc: "M", border: 4 }).data, n = m.length, S = 10, W = n * S;
  const raw = Buffer.alloc((W + 1) * W);
  for (let y = 0; y < W; y++) { raw[y * (W + 1)] = 0; for (let x = 0; x < W; x++) raw[y * (W + 1) + 1 + x] = m[Math.floor(y / S)][Math.floor(x / S)] ? 0 : 255; }
  const crcT = Array.from({ length: 256 }, (_, k) => { let c = k; for (let i = 0; i < 8; i++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(W, 4); ihdr[8] = 8; ihdr[9] = 0;
  fs.writeFileSync(path.join(TMP, "qr.png"), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", zlib.deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]));
}
execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
execFileSync("npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore" });
const A = ACCOUNTS.india, B = ACCOUNTS.britain;
const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, serviceWorkers: "block", locale: "en-GB", permissions: ["camera"] });
await installApi(context);
if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
const now = new Date().toISOString();
const shop = { accountId: "acc-b", gloobalId: B.symbolId, name: "Sharma Store", countryIso: "GB", handle: "sharma-store", side: "shop" };
await context.route(`${API_ORIGIN}/api/helloo/**`, (route) => {
  const p = new URL(route.request().url()).pathname;
  const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
  if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }] });
  if (p === "/api/helloo/chats" && route.request().method() === "POST") return j({ chat: { id: "chat-shop", side: "self", person: shop, lastAt: now, unread: 0 } });
  if (p === "/api/helloo/chats") return j({ chats: [{ id: "chat-shop", side: "self", person: shop, lastAt: now, last: { from: "acc-b", kind: "text", preview: "Your order is ready" }, unread: 1 }] });
  if (/lookup/.test(p)) return j({ person: { accountId: "acc-b", gloobalId: B.symbolId, name: "Sharma Store", countryIso: "GB" } });
  if (/\/messages$/.test(p)) return j({ messages: [], more: false });
  if (p === "/api/helloo/calls") return j({ calls: [] });
  if (p === "/api/helloo/calls/active") return j({ call: null });
  return j({ asks: [], prices: {}, blocked: [], invites: [], contacts: [], shops: [], photos: {} });
});
await context.route("**/api/social/**", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: [], stories: [], people: [], tags: [] }) }));
await context.route(`${ORIGIN}/**`, (route) => {
  let f = path.join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
  const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream";
  return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
});
const token = Buffer.from(JSON.stringify({ sub: A.symbolId, exp: Date.now() + 864e5 })).toString("base64url") + ".sig";
await context.addInitScript(({ A, token }) => {
  if (location.origin !== "https://helloo.test") return;
  localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency, accountId: "acc-a" }, phoneNumber: A.mobileNumber, token, savedAt: Date.now(), loggedInAt: new Date().toISOString(), biometricEnrolled: false }));
  localStorage.setItem("gloobal.permissionsGateSeen.v1", "1"); localStorage.setItem("gloobal.hasRegistered.v1", "1");
  localStorage.setItem("helloo.pushAsk.laterUntil.v1", String(Date.now() + 864e5));
}, { A, token });
test("scanner: a gallery QR opens that person's chat; 'Find someone' is GLOOBAL's search bar (no globe) and finds people you talk to", async () => {
const page = await context.newPage(); const errors = []; page.on("pageerror", (e) => errors.push(e.message));
await page.goto(ORIGIN + "/"); await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 }); await page.waitForTimeout(800);
await page.getByLabel("Scan a GLOOBAL QR").first().click();
await page.locator('input[type="file"]').first().setInputFiles(path.join(TMP, "qr.png"));
await page.getByText("United Kingdom").first().waitFor({ timeout: 8000 });
assert.match(await page.evaluate(() => document.body.innerText), /sharma-store/);
await page.goBack(); await page.waitForTimeout(600);
await page.getByLabel("Scan a GLOOBAL QR").first().click();
const find = page.getByRole("button", { name: /Find someone/ }).first();
await find.waitFor({ timeout: 8000 });
assert.equal(await page.getByRole("button", { name: /^Dial$/ }).count(), 0, "the scanner still offers Dial");
await find.click();
await page.getByTestId("helloo-find").waitFor();
assert.equal(await page.getByTestId("coverage-globe").count(), 0, "the Coverage globe is on Helloo's find screen");
assert.ok(await page.getByText("Find someone").first().isVisible(), "the title is hidden");
assert.ok(await page.getByRole("button", { name: /^Find/ }).last().isVisible(), "the pad is not open");
await page.locator("#quickpay-input").fill("■■");
const row = page.getByTestId("quickpay-paid-row").first();
await row.waitFor({ timeout: 5000 });
assert.match(await page.evaluate(() => document.body.innerText), /PEOPLE YOU TALK TO|People you talk to/);
assert.match(await row.innerText(), /Sharma Store/);
assert.ok(await page.getByRole("button", { name: "Pay Sharma Store" }).isVisible(), "no Pay on the row");
await page.getByRole("button", { name: "Message Sharma Store" }).click();
await page.getByText("United Kingdom").first().waitFor({ timeout: 8000 });
assert.equal(await page.getByTestId("helloo-find").count(), 0, "still on the find screen");

// Pay from the row: their chat, with Pay open.
const backToFind = async () => {
  for (let i = 0; i < 4 && !(await page.getByLabel("Scan a GLOOBAL QR").count()); i++) { await page.goBack(); await page.waitForTimeout(500); }
  await page.getByLabel("Scan a GLOOBAL QR").first().click();
  await page.getByRole("button", { name: /Find someone/ }).first().click();
  await page.getByTestId("helloo-find").waitFor();
};
await backToFind();
await page.locator("#quickpay-input").fill("■■");
await page.getByRole("button", { name: "Pay Sharma Store" }).click();
await page.waitForTimeout(2500);
if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
const paying = await page.evaluate(() => document.body.innerText);
assert.match(paying, /Pay sharma-store/, "Pay did not open for them");

// The whole ID and Find: who it is, with Message and Pay.
await backToFind();
await page.locator("#quickpay-input").fill("■■■■■■■■■■■■");
await page.getByRole("button", { name: /^Find/ }).last().click();
const card = page.getByTestId("quickpay-found");
await card.waitFor({ timeout: 8000 });
assert.ok(await page.getByTestId("quickpay-found-message").isVisible());
assert.ok(await page.getByTestId("quickpay-found-pay").isVisible());
await page.getByTestId("quickpay-found-message").click();
await page.getByText("United Kingdom").first().waitFor({ timeout: 8000 });
assert.deepEqual(errors, []);
await browser.close();
});
