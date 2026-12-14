// Notifications and sign-in, in a real browser (11 Dec 2026): Helloo as built
// (gloobal-helloo-preview/dist) against a fake server.
//   - Me → Notifications: on/off, and "Show message text".
//   - What a notification's buttons open: a game ("Play"), a post.
//   - A copy left open for weeks reloads itself when a newer build is live.
//   - A sign-in made in Helloo says it is Helloo's (90 days unused).
//
//   node --test tests/notifications-browser.test.mjs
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
const Rules = createRequire(path.join(GLOOBAL, "server", "package.json"))(path.join(GLOOBAL, "server", "lib", "hellooGames.js"));
const A = ACCOUNTS.india;

let browser;
before(() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
});
after(async () => { if (browser) await browser.close(); });

async function open({ url = "/", liveBuild = null, clock = false } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 }, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  const now = new Date().toISOString();
  const ravi = { accountId: "acc-c", gloobalId: "GLRAVIXXXXXX", name: "Ravi Kumar", countryIso: "IN", side: "self", badge: 1 };
  const game = Rules.gameFromBody({ game: { type: "chess", rated: true } }, { fromId: "acc-a", toId: "acc-c", inGroup: false });
  const msgs = [{ id: "t0", chatId: "c1", from: "acc-c", kind: "text", text: "Your move!", at: now }, { id: "g1", chatId: "c1", from: "acc-a", kind: "game", at: now, clientId: "g1", game: Rules.gameOut(game) }];
  const chats = [{ id: "c1", side: "self", person: ravi, lastAt: now, last: { from: "acc-c", kind: "text", preview: "Your move!" }, unread: 1 }];
  const saved = [];
  const reach = { people: { price: 0, closed: false }, business: { price: 0, closed: false }, currency: "INR", hideLastSeen: false, pushText: true, picture: { mode: "photo", emoji: "" }, month: { earned: 0, gaveBack: 0, payers: 0, turnedAway: 0 }, allowed: [], calls: { price: 0 } };
  await context.route(`${API_ORIGIN}/api/helloo/**`, async (route) => {
    const r = route.request();
    const p = new URL(r.url()).pathname;
    const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }] });
    if (p === "/api/helloo/chats") return j({ chats });
    if (p === "/api/helloo/chats/c1/messages") return j({ messages: msgs, more: false });
    if (/\/messages$/.test(p)) return j({ messages: [], more: false });
    if (p === "/api/helloo/reach" && r.method() === "PUT") { const b = JSON.parse(r.postData() || "{}"); saved.push(b); Object.assign(reach, b); return j(reach); }
    if (p === "/api/helloo/reach") return j(reach);
    if (p === "/api/helloo/calls") return j({ calls: [] });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    return j({ asks: [], prices: {}, blocked: [], invites: [], contacts: [], shops: [] });
  });
  await context.route("**/api/social/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: [], stories: [], people: [], tags: [], items: [] }) }));
  let builds = 0;
  await context.route(`${ORIGIN}/**`, (route) => {
    const u = new URL(route.request().url());
    // The live site's build, as the version check asks for it.
    if (u.pathname === "/" && u.searchParams.has("build") && liveBuild) { builds += 1; return route.fulfill({ status: 200, contentType: "text/html", body: `<!doctype html><script type="module" crossorigin src="${liveBuild}"></script>` }); }
    let f = path.join(DIST, decodeURIComponent(u.pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 90 * 864e5 })).toString("base64url") + ".sig";
  await context.addInitScript(({ A, token }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency, accountId: "acc-a" }, phoneNumber: A.mobileNumber, token, savedAt: Date.now(), loggedInAt: new Date().toISOString(), biometricEnrolled: false }));
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1");
    localStorage.setItem("gloobal.hasRegistered.v1", "1");
  }, { A, token });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (clock) await page.clock.install();
  await page.goto(ORIGIN + url);
  await page.getByTestId("helloo-bottom-bar").or(page.getByTestId("chess-sheet")).first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  return { context, page, errors, saved, builds: () => builds };
}
const onTab = (page) => page.evaluate(() => { const b = document.querySelector("[data-testid=helloo-bottom-bar] [aria-current=page]"); return b ? b.getAttribute("aria-label") : null; });

test("Me → Notifications: the state on this phone, and Show message text", async () => {
  const { context, page, saved, errors } = await open();
  await page.getByLabel("Me: profile, price and settings").first().click();
  await page.getByText("Notifications", { exact: true }).first().click();
  await page.getByTestId("helloo-notifications-panel").waitFor();
  assert.match(await page.getByTestId("helloo-push-state").innerText(), /Off on this phone|Not on this browser|Blocked/);
  const sw = page.getByTestId("helloo-push-text");
  assert.equal(await sw.getAttribute("aria-checked"), "true");
  await sw.click();
  await page.waitForTimeout(400);
  assert.deepEqual(saved.at(-1), { pushText: false });
  assert.equal(await sw.getAttribute("aria-checked"), "false");
  assert.match(await page.getByTestId("helloo-push-text-row").innerText(), /Only who it's from/);
  assert.match(await page.getByTestId("helloo-notifications-panel").innerText(), /Private chats never notify/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("Play on a game notification opens that game over its chat", async () => {
  const { context, page, errors } = await open({ url: "/?chat=c1&as=self&game=g1" });
  await page.getByTestId("chess-sheet").waitFor({ timeout: 10000 });
  assert.match(await page.getByTestId("chess-sheet").innerText(), /you vs Ravi/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("See post / a new follower open Social", async () => {
  const { context, page } = await open({ url: "/?social=activity" });
  await page.waitForTimeout(600);
  assert.equal(await onTab(page), "GLOOBAL Soocial");
  await context.close();
});

test("a copy left open for weeks reloads when it comes back and a newer build is live", async () => {
  const { context, page, builds, errors } = await open({ liveBuild: "/assets/index-NEWER123.js", clock: true });
  await page.evaluate(() => { window.__stillTheOldPage = true; });
  const setVisible = (v) => page.evaluate((v) => { Object.defineProperty(document, "visibilityState", { get: () => (v ? "visible" : "hidden"), configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }, v);
  // Back after a minute: nothing is checked.
  await setVisible(false); await page.clock.fastForward(60 * 1000); await setVisible(true);
  await page.waitForTimeout(300);
  assert.equal(builds(), 0, "it asked after only a minute away");
  assert.equal(await page.evaluate(() => window.__stillTheOldPage), true);
  // Back after three weeks: it asks, sees a newer build, and reloads.
  await setVisible(false); await page.clock.fastForward(21 * 24 * 60 * 60 * 1000);
  const reloaded = page.waitForEvent("load", { timeout: 10000 });
  await setVisible(true);
  await reloaded;
  assert.equal(builds(), 1);
  assert.equal(await page.evaluate(() => window.__stillTheOldPage), undefined, "the page was not reloaded");
  assert.deepEqual(errors, []);
  await context.close();
});

test("the same build live: no reload", async () => {
  const index = fs.readFileSync(path.join(DIST, "index.html"), "utf8");
  const same = index.match(/\/assets\/index-[^"']+\.js/)[0];
  const { context, page, builds } = await open({ liveBuild: same, clock: true });
  await page.evaluate(() => { window.__stillTheOldPage = true; });
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { get: () => "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.clock.fastForward(2 * 60 * 60 * 1000);
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { get: () => "visible", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await page.waitForTimeout(800);
  assert.equal(builds(), 1);
  assert.equal(await page.evaluate(() => window.__stillTheOldPage), true);
  await context.close();
});

test("a sign-in made in Helloo says it is Helloo's", () => {
  const bundle = fs.readFileSync(path.join(PREVIEW, "src", "HellooApp.jsx"), "utf8");
  const set = bundle.indexOf('gloobalSetClientApp("helloo")');
  assert.ok(set > 0, "Helloo never says it is Helloo");
  assert.ok(set < bundle.indexOf("function HellooRoot("), "it must run when the bundle loads, before any sign-in");
  assert.match(bundle, /gloobalClientApp \? \{ app: gloobalClientApp \} : \{\}/, "the login does not send it");
});
