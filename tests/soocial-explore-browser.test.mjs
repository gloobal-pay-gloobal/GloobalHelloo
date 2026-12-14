// Soocial's Explore, in a real browser with real touch (14 Dec 2026, the
// founder: "check reel and photo scroll properly; the side icons a little
// smaller; each number lined up with its icon; high numbers don't break
// it"). For you was fine and is left as it was.
//
// Needs the GLOOBAL checkout beside this one (GLOOBAL_ROOT, default
// ../gloobalv3) for its browser harness and Playwright. It builds Helloo first.
//
//   node --test tests/soocial-explore-browser.test.mjs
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

let browser;
before(() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
});
after(async () => { if (browser) await browser.close(); });


// A picture to look at: a coloured card with its number on it.
const pic = (n, hue) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},70%,55%)"/><stop offset="1" stop-color="hsl(${hue + 40},70%,35%)"/></linearGradient></defs><rect width="900" height="1600" fill="url(#g)"/><text x="450" y="820" font-size="160" font-family="sans-serif" font-weight="700" fill="white" text-anchor="middle">${n}</text></svg>`);
// Small, middling and very big numbers, so every width of count is seen.
const COUNTS = [
  { likes: 7, comments: 0, reposts: 0, saves: 1, views: 12 },
  { likes: 999999, comments: 25000000000, reposts: 123456, saves: 98765, views: 4567890123 },
  { likes: 5e15, comments: 56, reposts: 7, saves: 0, views: 999 },
];
async function open() {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 }, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  const now = new Date().toISOString();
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
  const mk = (i) => Object.assign({ id: "p" + i, mine: false, format: "post", author: { accountId: "acc-c", gloobalId: "GL-RAVI", name: "Ravi " + i, verified: true }, media: [0, 1, 2].map((k) => ({ id: `m${i}${k}`, kind: "photo", url: pic(`${i}·${k + 1}`, (i * 70 + k * 25) % 360) })), caption: "Post " + i, liked: false, reposted: false, saved: false, tags: [], at: now, createdAt: now }, COUNTS[(i - 1) % COUNTS.length]);
  await context.route("**/api/social/**", (route) => {
    const u = new URL(route.request().url());
    const list = /feed|explore|reels/.test(u.pathname) ? [1, 2, 3, 4].map(mk) : [];
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: list, grid: list, end: true, stories: [], people: [], tags: [] }) });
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
  const cdp = await context.newCDPSession(page);
  const swipe = async (x0, y0, x1, y1, steps = 10, ms = 240) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= steps; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] }); await page.waitForTimeout(ms / steps); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(900);
  };
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL Soocial"]').click();
  await page.getByTestId("social-post-media").first().waitFor({ timeout: 15000 });
  if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/soocial-feed.png` }); }
  await page.getByTestId("social-view-explore").click();
  await page.getByTestId("social-tile").first().waitFor({ timeout: 15000 });
  if (SHOTS) { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/soocial-grid.png` }); }
  return { context, page, errors, swipe };
}
// (shot is defined below; open() takes its two pictures itself)
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };
// Every side cell: its icon, its count, and the box they sit in.
const sideCells = (page) => page.evaluate(() => {
  // The column on screen: the reels above and below stay ready off screen.
  const box = [...document.querySelectorAll("[data-testid=social-viewer-side]")].find((x) => { const q = x.getBoundingClientRect(); return q.top >= 0 && q.bottom <= innerHeight; }); if (!box) return null;
  const b = box.getBoundingClientRect();
  return { box: { left: b.left, right: b.right, width: b.width }, cells: [...box.children].map((c) => {
    const svg = c.querySelector("svg").getBoundingClientRect(); const n = c.querySelector("span"); const r = n ? n.getBoundingClientRect() : null;
    const cr = c.getBoundingClientRect();
    return { id: c.dataset.testid, icon: svg.width, iconMid: svg.left + svg.width / 2, cell: { left: cr.left, right: cr.right, top: cr.top, bottom: cr.bottom }, num: n ? n.textContent : "", numMid: r ? r.left + r.width / 2 : null, numW: r ? r.width : 0, numL: r ? r.left : 0, numR: r ? r.right : 0, overflow: n ? n.scrollWidth > n.clientWidth + 0.5 : false };
  }) };
});
const checkSide = (s, where) => {
  assert.ok(s, `${where}: no side column`);
  for (const c of s.cells) {
    assert.ok(c.icon <= 24.5, `${where} ${c.id}: icon ${c.icon}px, wanted 24 at most`);
    if (c.num) {
      assert.ok(Math.abs(c.numMid - c.iconMid) <= 1, `${where} ${c.id}: "${c.num}" is ${(c.numMid - c.iconMid).toFixed(1)}px off its icon`);
      assert.ok(c.numL >= s.box.left - 0.5 && c.numR <= s.box.right + 0.5, `${where} ${c.id}: "${c.num}" spills out of the box`);
      assert.ok(!c.overflow, `${where} ${c.id}: "${c.num}" is cut`);
    }
  }
  for (let i = 1; i < s.cells.length; i++) assert.ok(s.cells[i].cell.top >= s.cells[i - 1].cell.bottom - 0.5, `${where}: ${s.cells[i].id} runs into the one above`);
};

test("Explore → a photo post: its photos slide one at a time, and the side column holds every number", async () => {
  const { context, page, errors, swipe } = await open();
  await page.getByTestId("social-tile").nth(1).click();
  const media = page.getByTestId("social-viewer-media");
  await media.waitFor();
  await page.waitForTimeout(600);
  await shot(page, "explore-viewer");
  checkSide(await sideCells(page), "post with big numbers");
  const strip = () => page.evaluate(() => { const s = document.querySelector("[data-testid=social-viewer-media] > div"); return { left: s.scrollLeft, w: s.clientWidth }; });
  await swipe(300, 420, 60, 424);
  let st = await strip();
  assert.ok(Math.abs(st.left - st.w) < 2, `one swipe left moves one photo (at ${st.left} of ${st.w})`);
  await swipe(300, 420, 60, 424);
  st = await strip();
  assert.ok(Math.abs(st.left - 2 * st.w) < 2, `a second swipe moves to the third photo (at ${st.left})`);
  await swipe(60, 420, 300, 424);
  st = await strip();
  assert.ok(Math.abs(st.left - st.w) < 2, `swiping back goes back one (at ${st.left})`);
  assert.deepEqual(errors, []);
  await context.close();
});

test("Explore → Reels: one swipe up is one reel, down goes back, numbers stay lined up on each", async () => {
  const { context, page, errors, swipe } = await open();
  await page.getByTestId("social-reels-fab").click();
  await page.getByTestId("social-reels-page").first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  const at = () => page.evaluate(() => { const s = document.querySelector("[data-testid=social-reels-scroll]"); return Math.round(s.scrollTop / s.clientHeight * 100) / 100; });
  assert.equal(await at(), 0);
  checkSide(await sideCells(page), "reel 1");
  await swipe(180, 560, 182, 300);
  assert.equal(await at(), 1, "one swipe up, one reel");
  await shot(page, "explore-reel");
  checkSide(await sideCells(page), "reel 2 (very big numbers)");
  await swipe(180, 560, 182, 300);
  assert.equal(await at(), 2);
  const biggest = await sideCells(page);
  assert.equal(biggest.cells[0].num, "999T+");
  checkSide(biggest, "reel 3 (999T+ likes)");
  await swipe(180, 300, 182, 560);
  assert.equal(await at(), 1, "one swipe down, back one");
  // Across on a reel's photos turns the photo, not the reel.
  await swipe(300, 420, 60, 424);
  assert.equal(await at(), 1, "a sideways swipe leaves the reel where it is");
  assert.deepEqual(errors, []);
  await context.close();
});

test("photos and videos have the same gentle corners, flat (no shadow under them)", async () => {
  const { context, page, errors } = await open();
  const tile = await page.getByTestId("social-tile").first().evaluate((e) => ({ r: getComputedStyle(e).borderTopLeftRadius, sh: getComputedStyle(e).boxShadow }));
  assert.equal(tile.r, "12px");
  await page.getByTestId("social-view-feed").click();
  const post = await page.getByTestId("social-post-media").first().evaluate((e) => ({ r: getComputedStyle(e).borderTopLeftRadius, sh: getComputedStyle(e).boxShadow }));
  assert.equal(post.r, "16px");
  assert.equal(post.sh, "none");
  assert.deepEqual(errors, []);
  await context.close();
});
