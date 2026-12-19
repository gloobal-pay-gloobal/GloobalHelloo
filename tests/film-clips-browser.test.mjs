// Clips of paid films (19 Dec 2026, the founder: a 30-second part of a
// 2-hour film is allowed on people's pages, with an automatic link to the
// full film, so the director gets free promotion). Helloo's real screens:
//   1. A fan's clip in Soocial shows "Watch the full film"; it opens the paid
//      film, and buying it from there tells GLOOBAL which clip it came
//      through (so the fan gets their share).
//   2. The film's maker turns clips on from the film's menu, agreeing to the
//      share with their PIN — against GLOOBAL's REAL rules code
//      (server/lib/filmClips.js on in-memory models).
//
//   node --test tests/film-clips-browser.test.mjs
//   SHOTS=/some/folder node --test tests/film-clips-browser.test.mjs
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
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
const { fakeModel } = await import(pathToFileURL(path.join(GLOOBAL, "tests", "fake-models.mjs")).href);
const { installApi, ACCOUNTS, API_ORIGIN } = harness;
const greq = createRequire(path.join(GLOOBAL, "package.json"));
const { chromium } = greq("playwright");
const express = greq("./server/node_modules/express");
const { createFilmClips } = greq("./server/lib/filmClips.js");
const { ffmpegPath } = greq("./server/lib/videoPrint.js");
const A = ACCOUNTS.india;
const SHOTS = process.env.SHOTS || "";
const VIDEO = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "clipvid-")), "clip.webm");

let browser;
before(() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
  execFileSync(ffmpegPath(), ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=360x640:rate=25", "-t", "8", "-c:v", "libvpx-vp9", "-deadline", "realtime", "-b:v", "600k", VIDEO]);
});
after(async () => { if (browser) await browser.close(); });

const oid = (n) => n.toString(16).padStart(24, "0");
const FILM = oid(4242);
const RAVI = { accountId: "acc-r", gloobalId: "GL-RAVI", name: "Ravi Films", verified: true };
const counts = { likes: 120, comments: 4, reposts: 2, saves: 9, views: 3400, at: new Date(Date.now() - 2 * 3600 * 1000).toISOString() };
const media = (id) => [{ id, kind: "video", url: `${API_ORIGIN}/media/clip.webm` }];
const filmPost = (mine = false) => ({ id: FILM, mine, format: "video", author: mine ? { accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, verified: true } : RAVI, media: media("mf"), caption: "Chandni Raat — the film\nA night in old Delhi.", pay: { mode: "once", price: 100, accessHours: 0, currency: "INR" }, duration: 6600, ...counts, tags: [], mentions: [], hashtags: [] });
const clipPost = { id: "clip1", mine: false, format: "reel", author: { accountId: "acc-p", gloobalId: "GL-PRIYA", name: "Priya", verified: true }, media: media("mc"), caption: "This scene 🔥", pay: { mode: "free" }, clipOf: { film: FILM, title: "Chandni Raat — the film", start: 1200, end: 1230, pay: { mode: "once", price: 100, currency: "INR" } }, ...counts, tags: [], mentions: [], hashtags: [] };

async function open({ feed, clipsServer = null }) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 }, serviceWorkers: "block", locale: "en-GB", deviceScaleFactor: SHOTS ? 2 : 1 });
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
  await context.route(`${API_ORIGIN}/media/**`, (route) => route.fulfill({ status: 200, contentType: "video/webm", body: fs.readFileSync(VIDEO) }));
  const bought = [];
  await context.route(`${API_ORIGIN}/api/social/**`, async (route) => {
    const req = route.request(); const u = new URL(req.url()); const p = u.pathname;
    const j = (o, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (p.endsWith(`/posts/${FILM}/clips`) && clipsServer) {
      const res = await fetch(clipsServer + p, { method: req.method(), headers: { "content-type": "application/json" }, body: req.method() === "GET" ? undefined : req.postDataBuffer() });
      return route.fulfill({ status: res.status, contentType: "application/json", body: Buffer.from(await res.arrayBuffer()) });
    }
    if (p === `/api/social/posts/${FILM}/watch` && req.method() === "GET") return j({ pay: { mode: "once", price: 100, accessHours: 0, currency: "INR" }, quote: { mode: "once", price: 100, accessHours: 0, currency: "INR", duration: 6600, wallet: { balance: 10000, currency: "INR", sameMoney: true, enough: true } }, access: { ok: false, why: "pay" } });
    if (p === `/api/social/posts/${FILM}/watch` && req.method() === "POST") { bought.push(JSON.parse(req.postData() || "{}")); return j({ access: { ok: true, why: "bought", until: null } }); }
    if (p === `/api/social/posts/${FILM}`) return j({ post: filmPost(false) });
    if (/feed|explore|reels/.test(p)) return j({ posts: feed, grid: feed, end: true, stories: [], people: [], tags: [] });
    return j({ posts: [], grid: [], end: true, stories: [], people: [], tags: [], items: [] });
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
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL Soocial"]').click();
  await page.getByTestId("social-post-media").first().waitFor({ timeout: 15000 });
  return { context, page, errors, bought };
}
const tap = async (loc) => { await loc.waitFor({ timeout: 15000 }); await loc.evaluate((n) => n.click()); };
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(700); await page.screenshot({ path: `${SHOTS}/${name}.png` }); } };

test("a fan's clip links to the paid film; buying it there says which clip it came through", async () => {
  const { context, page, errors, bought } = await open({ feed: [clipPost] });
  try {
    await shot(page, "clips-1-feed");
    // In the feed, the clip carries the link on its picture.
    assert.match(await page.getByTestId("social-post-fullfilm").innerText(), /Watch the full film[\s\S]*Chandni Raat — the film · 100 CEL \| ₹/);
    // Full screen too: Reels.
    await tap(page.getByTestId("social-view-explore"));
    await tap(page.getByTestId("social-tile").first());
    const btn = page.getByTestId("social-viewer-fullfilm").first();
    await btn.waitFor({ timeout: 15000 });
    assert.match(await btn.innerText(), /Watch the full film[\s\S]*Chandni Raat — the film · 100 CEL \| ₹/);
    await shot(page, "clips-2-clip-with-link");
    await tap(btn);
    await page.getByTestId("social-watch-gate").last().waitFor({ timeout: 15000 });
    assert.match(await page.getByTestId("social-watch-price").last().innerText(), /100/);
    await shot(page, "clips-3-film-paywall");
    await tap(page.getByTestId("social-watch-go").last());
    const pad = page.getByTestId("pay-pin");
    await pad.waitFor({ timeout: 10000 });
    for (const d of A.pin) await pad.getByRole("button", { name: `Digit ${d}`, exact: true }).click();
    await page.waitForFunction(() => !document.querySelector('[data-testid="pay-pin"]'), null, { timeout: 15000 });
    await page.waitForTimeout(500);
    assert.equal(bought.length, 1);
    assert.equal(bought[0].viaClip, "clip1", "the purchase names the clip it came through");
    assert.deepEqual(errors, []);
  } finally { await context.close(); }
});

test("the film's maker turns clips on and agrees to the share with their PIN (GLOOBAL's real rules code)", async () => {
  const m = { SocialPost: fakeModel(), SocialMedia: fakeModel(), VideoPrint: fakeModel(), ClipShare: fakeModel(), Transaction: fakeModel(), User: fakeModel() };
  m.SocialPost.rows.push({ _id: FILM, author: oid(777), format: "video", removedAt: null, pay: { mode: "once", price: 100, currency: "INR" }, duration: 6600, caption: "Chandni Raat — the film", clips: {}, clipOf: {}, media: [] });
  const pins = [];
  const clips = createFilmClips({ ...m, moneyCore: {}, withAtomicSession: async () => null, newReference: async () => "R", currencyOf: async () => "INR", checkPin: async (u, pin) => { pins.push(pin); return { ok: pin === A.pin }; }, log: { error() {} } });
  const ex = express(); ex.use(express.json());
  clips.mount(ex, { requireAuth: (req, res, next) => { req.authUser = { _id: oid(777) }; next(); } });
  const server = await new Promise((ok) => { const s = ex.listen(0, "127.0.0.1", () => ok(s)); });
  const { context, page, errors } = await open({ feed: [filmPost(true)], clipsServer: `http://127.0.0.1:${server.address().port}` });
  try {
    await tap(page.getByRole("button", { name: "More" }).first());
    await tap(page.getByText("Clips by others", { exact: true }));
    await page.getByTestId("film-clips").waitFor();
    assert.equal(await page.getByTestId("film-clips-allowed").getAttribute("aria-checked"), "false", "off until the maker turns them on");
    await tap(page.getByTestId("film-clips-allowed"));
    assert.equal(await page.getByTestId("film-clips-seconds").innerText(), "30 s");
    assert.equal(await page.getByTestId("film-clips-share").innerText(), "10%");
    assert.equal(await page.getByTestId("film-clips-save").locator("button").isDisabled(), true, "a share needs the PIN first");
    await shot(page, "clips-4-maker-rules");
    await tap(page.getByTestId("film-clips-pin"));
    await page.getByTestId("film-clips-pin-sheet").waitFor();
    await page.keyboard.type(A.pin);
    await page.getByTestId("film-clips-pin-sheet").waitFor({ state: "detached" });
    await tap(page.getByTestId("film-clips-save").locator("button"));
    await page.getByTestId("film-clips").waitFor({ state: "detached", timeout: 15000 });
    const film = m.SocialPost.rows[0];
    assert.equal(film.clips.allowed, true);
    assert.equal(film.clips.share, 10);
    assert.ok(film.clips.agreedAt, "the maker's yes to the share is kept");
    assert.deepEqual(pins, [A.pin]);
    assert.deepEqual(errors, []);
  } finally { await context.close(); server.close(); }
});
