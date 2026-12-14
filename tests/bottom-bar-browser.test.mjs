// The bottom bar and swiping between tabs (11 Dec 2026), in a real browser
// with real touch: Helloo as built (gloobal-helloo-preview/dist) against a
// fake server.
//
// Needs the GLOOBAL checkout beside this one (GLOOBAL_ROOT, default
// ../gloobalv3) for its browser harness and Playwright. It builds Helloo first.
//
//   node --test tests/bottom-bar-browser.test.mjs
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
const A = ACCOUNTS.india, B = ACCOUNTS.britain;

let browser;
before(() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
});
after(async () => { if (browser) await browser.close(); });

async function open({ width = 360, height = 780, inset = 0, posts = 2 } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width, height }, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  const now = new Date().toISOString();
  const shop = { accountId: "acc-b", gloobalId: B.symbolId, name: "Sharma Store", countryIso: "GB", handle: "sharma-store", side: "shop", badge: 1 };
  const chats = [{ id: "chat-shop", side: "self", person: shop, lastAt: now, last: { from: "acc-b", kind: "text", preview: "Your order is ready" }, unread: 1 }];
  await context.route(`${API_ORIGIN}/api/helloo/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }] });
    if (p === "/api/helloo/chats") return j({ chats });
    if (/\/messages$/.test(p)) return j({ messages: [], more: false });
    if (p === "/api/helloo/calls") return j({ calls: [] });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/badge") return j({ count: 1 });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    return j({ asks: [], prices: {}, blocked: [], invites: [], contacts: [], shops: [] });
  });
  await context.route("**/api/social/**", (route) => {
    const u = new URL(route.request().url());
    const mk = (i) => ({ id: "p" + i, mine: false, author: { accountId: "acc-c", gloobalId: "GL-RAVI", name: "Ravi " + i, verified: true }, media: [{ id: "a" + i, kind: "photo", url: "" }, { id: "b" + i, kind: "photo", url: "" }], caption: "Post " + i, likes: i === 1 ? 12 : 999999, liked: false, comments: i === 1 ? 3 : 25000000000, reposts: 1, reposted: false, saves: 1, saved: false, views: 48, tags: [], at: now, createdAt: now });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: /feed|explore/.test(u.pathname) ? Array.from({ length: posts }, (_, i) => mk(i + 1)) : [], stories: [], people: [], tags: [] }) });
  });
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
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1");
    localStorage.setItem("gloobal.hasRegistered.v1", "1");
  }, { A, token });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const cdp = await context.newCDPSession(page);
  if (inset) await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: inset } });
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  const swipe = async (x0, y0, x1, y1, steps = 10, ms = 240) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= steps; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] }); await page.waitForTimeout(ms / steps); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(700);
  };
  const on = () => page.evaluate(() => { const b = document.querySelector("[data-testid=helloo-bottom-bar] [aria-current=page]"); return b ? b.getAttribute("aria-label") : null; });
  const bar = () => page.evaluate(() => {
    const el = document.querySelector("[data-testid=helloo-bottom-bar]");
    if (!el) return null;
    const r = (n) => { const q = n.getBoundingClientRect(); return { left: q.left, right: q.right, top: q.top, bottom: q.bottom, w: q.width, h: q.height }; };
    return { bar: r(el), buttons: [...el.querySelectorAll("button")].map((b) => Object.assign({ label: b.getAttribute("aria-label"), icon: r(b.querySelector("svg")) }, r(b))), height: innerHeight, width: innerWidth };
  });
  return { context, page, errors, swipe, on, bar };
}

test("the bar: Calls, Messages, Social, Bazaar, then a bigger +", async () => {
  const { context, bar, errors } = await open();
  const b = await bar();
  assert.deepEqual(b.buttons.map((x) => x.label), ["Calls", "Messages", "GLOOBAL Soocial", "GLOOBAL बाज़ार", "New chat or call"]);
  const plus = b.buttons[4];
  for (const t of b.buttons.slice(0, 4)) assert.ok(plus.icon.w > t.icon.w, "the + icon is bigger than the tab icons");
  assert.ok(plus.w >= 52, "the + button is big enough to hit");
  for (let i = 1; i < b.buttons.length; i++) assert.ok(b.buttons[i].left >= b.buttons[i - 1].right - 0.5, "buttons overlap");
  assert.deepEqual(errors, []);
  await context.close();
});

for (const [label, width, height, inset] of [["no inset (a browser tab)", 360, 640, 0], ["3-button bar drawn over the app", 360, 640, 48], ["gesture line", 360, 640, 24], ["small phone, 3-button bar", 320, 568, 48]]) {
  test(`the bar clears Android's navigation: ${label}`, async () => {
    const { context, bar } = await open({ width, height, inset });
    const b = await bar();
    for (const x of b.buttons) {
      assert.ok(x.bottom <= height - inset + 0.5, `${x.label} reaches under the navigation (${x.bottom} > ${height - inset})`);
      assert.ok(x.left >= 0 && x.right <= width, `${x.label} is off the screen`);
    }
    await context.close();
  });
}

test("the bar steps aside for the keyboard, and comes back when it closes with the search box still selected", async () => {
  const { context, page, bar } = await open();
  const kb = (open) => page.evaluate((open) => { const h = open ? innerHeight - 300 : innerHeight; Object.defineProperty(visualViewport, "height", { get: () => h, configurable: true }); visualViewport.dispatchEvent(new Event("resize")); }, open);
  await page.getByTestId("helloo-find").click();
  await kb(true); await page.waitForTimeout(300);
  assert.equal(await bar(), null);
  await kb(false); await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.activeElement && document.activeElement.getAttribute("data-testid")), "helloo-find");
  assert.notEqual(await bar(), null);
  await context.close();
});

test("Back from Calls returns to Messages", async () => {
  const { context, page, on } = await open();
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="Calls"]').click();
  await page.waitForTimeout(500);
  assert.equal(await on(), "Calls");
  await page.goBack().catch(() => {});
  await page.waitForTimeout(800);
  assert.equal(await on(), "Messages");
  await context.close();
});

test("scrolled to the end of Social, nothing sits under the bar or the +", async () => {
  const { context, page, bar } = await open({ width: 360, height: 640, inset: 48, posts: 4 });
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL Soocial"]').click();
  await page.getByTestId("social-actions").first().waitFor();
  await page.evaluate(() => document.querySelectorAll("*").forEach((e) => { if (e.scrollHeight > e.clientHeight + 5 && /auto|scroll/.test(getComputedStyle(e).overflowY)) e.scrollTop = 1e6; }));
  await page.waitForTimeout(500);
  const last = await page.evaluate(() => { const all = document.querySelectorAll("[data-testid=social-actions]"); return all[all.length - 1].getBoundingClientRect().bottom; });
  assert.ok(last <= (await bar()).bar.top + 0.5, "the last post's buttons sit under the bar");
  await context.close();
});

test("every count sits centred on its icon (normal and very big numbers)", async () => {
  const { context, page } = await open();
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL Soocial"]').click();
  await page.getByTestId("social-actions").first().waitFor();
  const off = await page.evaluate(() => [...document.querySelectorAll("[data-testid=social-actions]")].flatMap((row) => [...row.querySelectorAll("button, [data-testid=social-views]")].map((cell) => {
    const svg = cell.querySelector("svg"); const num = [...cell.querySelectorAll("span")].find((s) => /\d/.test(s.textContent) && !s.querySelector("span"));
    if (!svg || !num) return null;
    const a = svg.getBoundingClientRect(), b = num.getBoundingClientRect();
    return Math.abs((a.top + a.height / 2) - (b.top + b.height / 2));
  }).filter((v) => v !== null)));
  assert.ok(off.length >= 6, "found the counts");
  for (const v of off) assert.ok(v <= 1, `a count is ${v.toFixed(1)}px off its icon's middle`);
  await context.close();
});

test("swiping between tabs, and every swipe it must leave alone", async () => {
  const { context, page, swipe, on, errors } = await open({ posts: 2 });
  assert.equal(await on(), "Messages");
  await swipe(300, 600, 60, 603); assert.equal(await on(), "GLOOBAL Soocial", "swipe left on Messages");
  // A post's photos scroll sideways themselves: the photos move, not the tab.
  const media = page.getByTestId("social-post-media").first();
  await media.scrollIntoViewIfNeeded();
  const mb = await media.boundingBox();
  await swipe(mb.x + mb.width - 40, mb.y + mb.height / 2, mb.x + 40, mb.y + mb.height / 2);
  assert.equal(await on(), "GLOOBAL Soocial", "swipe on a post's photos");
  await page.evaluate(() => document.querySelectorAll("*").forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
  const nb = await page.locator("text=Ravi 1").first().boundingBox(); const ny = Math.round(nb.y + nb.height / 2);
  // Social's own swipe: For you -> Explore, and back to For you only.
  await swipe(300, ny, 60, ny + 3);
  assert.equal(await page.getByTestId("helloo-bottom-bar").count(), 0, "Explore opens (the bar hides there)");
  await swipe(60, 300, 300, 303);
  assert.equal(await on(), "GLOOBAL Soocial", "back from Explore lands on For you, not Messages");
  await page.evaluate(() => document.querySelectorAll("*").forEach((e) => { if (e.scrollTop > 0) e.scrollTop = 0; }));
  const nb2 = await page.locator("text=Ravi 1").first().boundingBox(); const ny2 = Math.round(nb2.y + nb2.height / 2);
  await swipe(60, ny2, 300, ny2 + 3); assert.equal(await on(), "Messages", "swipe right on Social");
  await swipe(60, 600, 300, 603); assert.equal(await on(), "Calls", "swipe right on Messages");
  await swipe(60, 600, 300, 603); assert.equal(await on(), "Calls", "nothing further right of Calls");
  await swipe(8, 600, 250, 603); assert.equal(await on(), "Calls", "from the very left edge (Android back)");
  await swipe(352, 600, 100, 603); assert.equal(await on(), "Calls", "from the very right edge (Android back)");
  await swipe(180, 600, 190, 250); assert.equal(await on(), "Calls", "an up-and-down scroll");
  await swipe(280, 600, 230, 603, 10, 600); assert.equal(await on(), "Calls", "a short slow nudge");
  await swipe(300, 600, 60, 603); assert.equal(await on(), "Messages", "swipe left on Calls");
  const sb = await page.getByTestId("helloo-find").boundingBox(); const sy = Math.round(sb.y + sb.height / 2);
  await swipe(330, sy, 100, sy + 3); assert.equal(await on(), "Messages", "across the search box");
  await page.getByTestId("helloo-find").click();
  await swipe(300, 600, 60, 603); assert.equal(await on(), "Messages", "anywhere while typing");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Ads & Earn opens from Bazaar, and lights Bazaar in the bar", async () => {
  const { context, page, on } = await open();
  await context.route("**/api/ads/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, currency: "INR", price: 2, topics: [], allTopics: ["food"], priceMin: 1, priceMax: 50, today: { count: 0, cap: 20, earned: 0 }, month: { earned: 0 }, rows: [], ad: null, why: "none", hashtags: [] }) }));
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL बाज़ार"]').click();
  await page.getByTestId("helloo-bazaar-earn").click();
  await page.waitForTimeout(1200);
  assert.equal(await on(), "GLOOBAL बाज़ार");
  await context.close();
});
