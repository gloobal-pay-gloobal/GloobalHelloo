// Helloo with no internet (30 Dec 2026), in a real browser: Helloo as built
// against a stand-in GLOOBAL server that can be cut off.
//   - Chats and their latest messages are kept on the phone: with no
//     internet, Helloo opens with them, says so, and the chat opens.
//   - A message written with no internet waits (a clock, not "not sent")
//     and goes by itself, once, when the internet is back.
//   - A private chat is never kept; signing out empties the phone.
//
//   node --test tests/offline-chats-browser.test.mjs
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

const ago = (min) => new Date(Date.now() - min * 60000).toISOString();
async function open() {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  const ravi = { accountId: "acc-r", gloobalId: "GL-RAVI", name: "Ravi Kumar", countryIso: "IN" };
  const secret = { accountId: "acc-s", gloobalId: "GL-SECR", name: "Secret Friend", countryIso: "IN" };
  const s = {
    offline: false, sent: [],
    chats: [
      { id: "chat-ravi", side: "self", person: ravi, lastAt: ago(3), last: { from: "acc-r", kind: "text", preview: "Chai at 5?" }, unread: 0 },
      { id: "chat-secret", side: "self", private: true, savedName: "S", person: secret, lastAt: ago(9), last: { from: "acc-s", kind: "text", preview: "hidden words" }, unread: 0 },
    ],
    msgs: [
      { id: "m1", chatId: "chat-ravi", from: "acc-a", kind: "text", text: "Free this evening?", at: ago(5), clientId: "m1" },
      { id: "m2", chatId: "chat-ravi", from: "acc-r", kind: "text", text: "Chai at 5?", at: ago(3), clientId: "m2" },
    ],
  };
  const cut = (route) => route.abort("internetdisconnected");
  await context.route(`${API_ORIGIN}/**`, async (route) => {
    if (s.offline) return cut(route);
    return route.fallback();
  });
  await context.route(`${API_ORIGIN}/api/helloo/**`, (route) => {
    if (s.offline) return cut(route);
    const u = new URL(route.request().url()); const p = u.pathname; const method = route.request().method();
    let body = {}; try { body = route.request().postDataJSON() || {}; } catch (e) { /* none */ }
    const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }] });
    if (p === "/api/helloo/chats" && method === "GET") return j({ chats: s.chats });
    if (p === "/api/helloo/chats/chat-ravi/messages" && method === "GET") return j({ chat: s.chats[0], messages: s.msgs, more: false });
    if (p === "/api/helloo/chats/chat-secret/messages" && method === "GET") return j({ chat: s.chats[1], messages: [{ id: "x1", chatId: "chat-secret", from: "acc-s", kind: "text", text: "hidden words", at: ago(9), clientId: "x1" }], more: false });
    if (p === "/api/helloo/chats/chat-ravi/messages" && method === "POST") {
      s.sent.push(body);
      const m = { id: "s" + s.sent.length, chatId: "chat-ravi", from: "acc-a", kind: body.kind, text: body.text, at: new Date().toISOString(), clientId: body.clientId };
      return j({ message: m });
    }
    if (p === "/api/helloo/calls") return j({ calls: [] });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    if (p === "/api/helloo/presence") return j({ online: false, lastSeenAt: null });
    return j({ asks: [], prices: {}, blocked: [], invites: [], contacts: [], shops: [], messages: [], more: false, rule: { free: true } });
  });
  await context.route("**/api/social/**", (route) => (s.offline ? cut(route) : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: [], stories: [], people: [], tags: [] }) })));
  await context.route(`${ORIGIN}/**`, (route) => {
    let f = path.join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 864e5 })).toString("base64url") + ".sig";
  await context.addInitScript(({ A, token }) => {
    if (location.origin !== "https://helloo.test") return;
    if (!sessionStorage.getItem("t.seeded")) {
      sessionStorage.setItem("t.seeded", "1");
      localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, accountId: "acc-a", fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency }, token }));
      localStorage.setItem("gloobal.permissionsGateSeen.v1", "1"); localStorage.setItem("gloobal.hasRegistered.v1", "1");
    }
    // The phone's own "no internet", as the page sees it.
    if (sessionStorage.getItem("t.offline") === "1") Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false });
  }, { A, token });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 25000 });
  const goOffline = async () => { s.offline = true; await page.evaluate(() => { sessionStorage.setItem("t.offline", "1"); Object.defineProperty(navigator, "onLine", { configurable: true, get: () => false }); window.dispatchEvent(new Event("offline")); }); };
  const goOnline = async () => { s.offline = false; await page.evaluate(() => { sessionStorage.removeItem("t.offline"); Object.defineProperty(navigator, "onLine", { configurable: true, get: () => true }); window.dispatchEvent(new Event("online")); }); };
  // Helloo's home shows only what is new; a chat opens by typing its name.
  const openRavi = async () => {
    await page.getByPlaceholder("Type a name to open a chat").fill("Ravi");
    await page.getByText("Ravi Kumar").first().click();
  };
  const kept = () => page.evaluate(() => new Promise((resolve) => {
    const req = indexedDB.open("helloo-kept", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("kv");
    req.onsuccess = () => { const db = req.result; const out = {}; const tx = db.transaction("kv"); const st = tx.objectStore("kv"); const c = st.openCursor(); c.onsuccess = () => { const cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else resolve(out); }; };
  }));
  return { context, page, errors, s, goOffline, goOnline, kept, openRavi };
}

test("with no internet Helloo opens with its chats from the phone; a message waits and goes by itself", async () => {
  const { context, page, errors, s, goOffline, goOnline, kept, openRavi } = await open();
  await openRavi();
  await page.getByText("Chai at 5?").last().waitFor();
  await page.waitForTimeout(1600); // kept after a second
  let k = await kept();
  const chatsKey = Object.keys(k).find((x) => x.startsWith("chats:"));
  assert.ok(chatsKey, "the chat list is kept");
  assert.deepEqual(k[chatsKey].rows.map((c) => c.id), ["chat-ravi"], "never the private chat");
  const threadKey = Object.keys(k).find((x) => x.startsWith("thread:") && x.endsWith(":chat-ravi"));
  assert.deepEqual(k[threadKey].messages.map((m) => m.text), ["Free this evening?", "Chai at 5?"]);
  // No internet, and Helloo opened again.
  await goOffline();
  await page.reload();
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 25000 });
  await page.getByTestId("helloo-offline-banner").waitFor({ timeout: 10000 });
  assert.match(await page.getByTestId("helloo-offline-banner").textContent(), /No internet · chats saved on this phone/);
  await shot(page, "offline-1-chats");
  await openRavi();
  await page.getByText("Free this evening?").waitFor({ timeout: 10000 });
  // Written with no internet: a clock, and nothing sent.
  const box = page.locator("textarea, input[type=text]").last();
  await box.fill("Yes! See you at 5");
  await box.press("Enter");
  await page.locator('[data-helloo-queued="1"]').first().waitFor({ timeout: 10000 });
  await page.getByText("No internet · it sends by itself when you're back online").waitFor();
  await shot(page, "offline-2-waiting");
  assert.equal(s.sent.length, 0);
  k = await kept();
  const outKey = Object.keys(k).find((x) => x.startsWith("outbox:"));
  assert.equal(k[outKey].length, 1);
  // Internet back: it goes, once, and the clock goes.
  await goOnline();
  for (let i = 0; i < 40 && !s.sent.length; i++) await page.waitForTimeout(250);
  assert.equal(s.sent.length, 1);
  assert.equal(s.sent[0].text, "Yes! See you at 5");
  await page.waitForFunction(() => !document.querySelector('[data-helloo-queued="1"]'));
  await page.waitForTimeout(400);
  assert.equal(s.sent.length, 1, "sent once");
  k = await kept();
  assert.equal(k[outKey].length, 0, "the outbox is empty");
  await shot(page, "offline-3-sent");
  assert.deepEqual(errors, []);
  await context.close();
});

test("a message written offline survives Helloo being closed, and goes when it opens online", async () => {
  const { context, page, errors, s, goOffline, kept, openRavi } = await open();
  await openRavi();
  await page.getByText("Chai at 5?").last().waitFor();
  await page.waitForTimeout(1600);
  await goOffline();
  const box = page.locator("textarea, input[type=text]").last();
  await box.fill("On my way");
  await box.press("Enter");
  await page.locator('[data-helloo-queued="1"]').first().waitFor({ timeout: 10000 });
  // Closed and opened again, online now.
  s.offline = false;
  await page.evaluate(() => sessionStorage.removeItem("t.offline"));
  await page.reload();
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 25000 });
  for (let i = 0; i < 60 && !s.sent.length; i++) await page.waitForTimeout(250);
  assert.equal(s.sent.length, 1);
  assert.equal(s.sent[0].text, "On my way");
  const k = await kept();
  assert.equal(k[Object.keys(k).find((x) => x.startsWith("outbox:"))].length, 0);
  assert.deepEqual(errors, []);
  await context.close();
});

test("signing out leaves nothing of the account on the phone", async () => {
  const { context, page, kept } = await open();
  await page.waitForTimeout(1600);
  assert.ok(Object.keys(await kept()).length > 0);
  await page.evaluate(() => window.dispatchEvent(new CustomEvent("gloobal:sessionExpired", { detail: { reason: "expired" } })));
  await page.getByTestId("helloo-signin").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(500);
  assert.deepEqual(Object.keys(await kept()), []);
  await context.close();
});
