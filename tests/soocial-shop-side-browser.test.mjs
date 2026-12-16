// The shop side of Soocial, in a real browser (14 Dec 2026, the founder: "a
// social feed, not a commerce feed"): a shop's For you carries its
// questions to other shops and the milestones of shops it follows (with
// Cheer); its Explore, what shops talk about, the makers and behind the
// counter; a shop's page, how it is growing. The person's side is as it was.
//
// Needs the GLOOBAL checkout beside this one (GLOOBAL_ROOT, default
// ../gloobalv3) for its browser harness and Playwright. It builds Helloo first.
//
//   node --test tests/soocial-shop-side-browser.test.mjs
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



const pic = (label, hue) => "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="hsl(${hue},60%,50%)"/><text x="400" y="520" font-size="90" font-family="sans-serif" font-weight="700" fill="white" text-anchor="middle">${label}</text></svg>`);
const NOW = new Date().toISOString();
const shop = (n, handle, name) => ({ accountId: "acc-" + n, gloobalId: "GL" + n.toUpperCase().padEnd(10, "X"), name, handle, side: "shop", verified: true });
const KAKA = shop("k", "kaka.bakery", "Kaka Bakery"), MEENA = shop("m", "meenas.kitchen", "Meena's Kitchen"), CHAI = shop("c", "chai.point", "Chai Point");
const RAVI = { accountId: "acc-r", gloobalId: "GLRAVIXXXXXX", name: "Ravi Kumar", side: "self", verified: true };
const post = (id, author, caption, extra) => Object.assign({ id, author, mine: false, format: "post", media: [{ id: id + "m", kind: "photo", url: pic(caption.slice(0, 10), id.length * 40) }], caption, likes: 12, comments: 2, reposts: 0, saves: 1, views: 80, liked: false, saved: false, reposted: false, tags: [], at: NOW, createdAt: NOW }, extra || {});
const ASK = { id: "ask1", author: CHAI, mine: false, format: "ask", media: [], caption: "How do you keep deliveries hot in winter without plastic?", comments: 24, likes: 0, reposts: 0, saves: 0, views: 0, tags: [], at: NOW, createdAt: NOW, answer: { text: "Cloth-lined steel boxes. Customers return them for 10% off.", by: KAKA } };
const MILESTONE = { key: "followers:1000", kind: "followers", n: 1000, shop: MEENA, story: "From one jar of mango pickle", cheers: 85, cheered: false, cheerFaces: [KAKA, CHAI] };

async function open({ side = "shop", me = null } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 }, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  await context.route(`${API_ORIGIN}/api/helloo/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }, { as: "acc-a", kind: "shop", accountId: "acc-a", gloobalId: A.symbolId, name: "Sharma Sweets", handle: "sharma.sweets", fresh: 0 }] });
    if (p === "/api/helloo/chats") return j({ chats: [] });
    if (p === "/api/helloo/calls") return j({ calls: [] });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    if (me && p === "/api/helloo/reach") return j(me.reach);
    if (me && p === "/api/helloo/earnings") return j(me.earnings);
    return j({ asks: [], prices: {}, blocked: [], invites: [], contacts: [], shops: [], messages: [], more: false });
  });
  const sent = [];
  await context.route("**/api/social/**", async (route) => {
    const r = route.request(); const u = new URL(r.url()); const p = u.pathname;
    const onShop = (u.searchParams.get("as") || "self") !== "self";
    const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (r.method() === "POST") { const b = JSON.parse(r.postData() || "{}"); sent.push({ path: p, body: b, as: u.searchParams.get("as") });
      if (p === "/api/social/cheer") return j({ cheers: b.on === false ? 85 : 86, cheered: b.on !== false });
      if (p === "/api/social/posts" && b.format === "ask") return j({ post: Object.assign({}, ASK, { id: "ask-new", author: Object.assign({}, KAKA, { handle: "sharma.sweets", name: "Sharma Sweets" }), caption: b.caption, comments: 0, answer: null, mine: true }) });
      return j({});
    }
    if (p === "/api/social/feed") return j(onShop ? { posts: [post("k1", KAKA, "5 a.m. and the first tray of plum cakes is out"), ASK, post("m1", MEENA, "How we pack namkeen, no plastic")], milestones: [MILESTONE], end: true } : { posts: [post("r1", RAVI, "Morning walk")], end: true });
    if (p === "/api/social/explore") return j(onShop ? { grid: [post("k2", KAKA, "Cupcakes"), post("c2", CHAI, "Chai")], tags: [], talked: [{ tag: "makingof", posts: 9, rise: 3 }, { tag: "christmasbaking", posts: 4, rise: null }], makers: [Object.assign({}, CHAI, { story: "Our chai, forty years one way.", shopNow: { since: 2021, followersMonth: 240, postsMonth: 6, category: "food" } })], behind: [post("b1", CHAI, "Behind", { format: "reel" })] } : { grid: [post("r2", RAVI, "Sunset")], tags: [] });
    if (p.startsWith("/api/social/profile/")) return j({ profile: Object.assign({}, CHAI, { posts: 12, followers: 2100, following: 8, isFollowing: false, followsMe: false, isMe: false, on: true, bio: "Our chai, forty years one way.", shopNow: { since: 2021, followersMonth: 240, postsMonth: 6 } }), grid: [] });
    if (p === "/api/social/posts/ask1/comments") return j({ comments: [] });
    return j({ posts: [], stories: [], people: [], tags: [], grid: [] });
  });
  await context.route(`${ORIGIN}/**`, (route) => {
    let f = path.join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 864e5 })).toString("base64url") + ".sig";
  await context.addInitScript(({ A, token, side, openMe }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency, accountId: "acc-a" }, phoneNumber: A.mobileNumber, token, savedAt: Date.now(), loggedInAt: new Date().toISOString(), biometricEnrolled: false }));
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1");
    localStorage.setItem("gloobal.hasRegistered.v1", "1");
    // Chats and calls as the person (Helloo asks once when there is a shop).
    localStorage.setItem("helloo.face", JSON.stringify({ account: "acc-a", as: "self" }));
    localStorage.setItem("helloo.social.as", JSON.stringify({ account: "acc-a", as: side === "shop" ? "acc-a" : "self" }));
    if (openMe) sessionStorage.setItem("helloo.openMe", "1");
  }, { A, token, side, openMe: Boolean(me) });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(ORIGIN + "/");
  if (me) { await page.getByTestId("helloo-me-earned").waitFor({ timeout: 20000 }); return { context, page, errors, sent }; }
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  await page.waitForTimeout(800);
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL Soocial"]').click({ timeout: 8000 });
  await page.getByTestId("social-home").waitFor({ timeout: 15000 });
  await page.waitForTimeout(800);
  return { context, page, errors, sent };
}
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false }); } };

test("a shop's For you: a question to shops with its answer, a milestone to cheer", async () => {
  const { context, page, errors, sent } = await open();
  const ask = page.getByTestId("social-ask");
  await ask.waitFor({ timeout: 10000 });
  assert.match(await ask.innerText(), /ASK SHOPS[\s\S]*keep deliveries hot[\s\S]*kaka\.bakery:[\s\S]*steel boxes[\s\S]*24 answers/i);
  const ms = page.getByTestId("social-milestone");
  assert.match(await ms.innerText(), /meenas\.kitchen reached 1K followers[\s\S]*mango pickle[\s\S]*85 shops cheered/);
  await ms.scrollIntoViewIfNeeded();
  await shot(page, "shop-feed");
  await page.getByTestId("social-cheer").click();
  await page.waitForTimeout(400);
  assert.equal(await page.getByTestId("social-cheer").getAttribute("aria-pressed"), "true");
  assert.match(await page.getByTestId("social-milestone-count").innerText(), /86 shops cheered/);
  const c = sent.find((x) => x.path === "/api/social/cheer");
  assert.deepEqual([c.body.key, c.body.on, c.as], ["followers:1000", true, "acc-a"]);
  await page.getByTestId("social-ask-reply").click();
  await page.waitForTimeout(400);
  assert.deepEqual(errors, []);
  await context.close();
});

test("a shop asks other shops from +: words only, and it lands at the top", async () => {
  const { context, page, errors, sent } = await open();
  await page.getByTestId("helloo-new-chat").click();
  await page.getByTestId("social-add-ask").click();
  const box = page.getByTestId("social-ask-input");
  await box.waitFor();
  assert.equal(await page.getByTestId("social-ask-send").isDisabled(), true, "nothing to send yet");
  await box.fill("Which courier is best for cakes in Delhi?");
  await shot(page, "shop-ask");
  await page.getByTestId("social-ask-send").click();
  await page.waitForTimeout(600);
  const a = sent.find((x) => x.path === "/api/social/posts");
  assert.deepEqual([a.body.format, a.body.caption, a.as], ["ask", "Which courier is best for cakes in Delhi?", "acc-a"]);
  assert.match(await page.getByTestId("social-ask").first().innerText(), /Which courier is best[\s\S]*No answers yet[\s\S]*Answer/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("a shop's Explore: what shops talk about, the makers, behind the counter, then more from shops", async () => {
  const { context, page, errors } = await open();
  await page.getByTestId("social-view-explore").click();
  await page.getByTestId("social-shop-explore").waitFor({ timeout: 10000 });
  assert.deepEqual((await page.getByTestId("social-talked").allInnerTexts()).map((t) => t.replace(/\s+/g, " ")), ["#makingof ↑ 3×", "#christmasbaking ↑ new"]);
  const maker = page.getByTestId("social-maker").first();
  assert.match(await maker.innerText(), /chai\.point[\s\S]*Since 2021[\s\S]*forty years[\s\S]*\+240 followers this month[\s\S]*6 posts this month/);
  assert.equal(await page.getByTestId("social-behind").count(), 1);
  assert.match(await page.getByTestId("social-shop-explore").locator("..").innerText(), /More from shops/i);
  await shot(page, "shop-explore");
  // A maker opens its page: how it is growing, under its name.
  await maker.locator("button").first().click();
  await page.getByTestId("social-shop-now").waitFor({ timeout: 10000 });
  assert.match(await page.getByTestId("social-shop-now").innerText(), /On GLOOBAL since 2021[\s\S]*\+240 followers this month[\s\S]*6 posts this month/);
  await shot(page, "shop-profile");
  assert.deepEqual(errors, []);
  await context.close();
});

test("the person's side is as it was: no questions, no milestones, no shop Explore, + is a post", async () => {
  const { context, page, errors } = await open({ side: "self" });
  await page.waitForTimeout(500);
  assert.equal(await page.getByTestId("social-ask").count(), 0);
  assert.equal(await page.getByTestId("social-milestone").count(), 0);
  await page.getByTestId("social-view-explore").click();
  await page.waitForTimeout(600);
  assert.equal(await page.getByTestId("social-shop-explore").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

// 15 Dec (the founder, on his own profile): no activity button on the
// right (My activity is in the heart panel), editing is the pencil on the
// photo, and one + (the bottom bar's) for a new post.
test("my own profile: edit on the photo, one +, no side buttons", async () => {
  const { context, page, errors } = await open({ side: "self" });
  await context.route("**/api/social/profile/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, profile: { accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, side: "self", verified: true, posts: 6, followers: 2, following: 2, isMe: true, on: true, bio: "Founder" }, grid: [] }) }));
  await context.route("**/api/social/accounts", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, accounts: { self: { on: true, followers: 2 }, "acc-a": { on: true, followers: 5 } } }) }));
  await page.getByTestId("social-me").click();
  await page.getByTestId("social-profiles-layer").waitFor();
  await page.getByTestId("social-as-self").click();
  await page.getByTestId("social-cover").waitFor({ timeout: 10000 });
  await page.waitForTimeout(600);
  await shot(page, "own-profile");
  assert.equal(await page.getByTestId("social-profile-fabs").count(), 0, "no buttons stacked on the right");
  assert.equal(await page.getByTestId("social-profile-mine").count(), 0);
  assert.equal(await page.getByTestId("social-profile-new").count(), 0, "the bottom bar's + is the one");
  const pencil = page.getByTestId("social-profile-edit");
  await pencil.click();
  await page.getByTestId("social-edit").waitFor({ timeout: 5000 });
  await page.keyboard.press("Escape").catch(() => {});
  await page.goBack().catch(() => {});
  await page.waitForTimeout(500);
  if (await page.getByTestId("social-edit").count()) await page.getByTestId("social-edit").locator("xpath=ancestor::*[@role='dialog'][1]").locator("button[aria-label=Close], button[aria-label=Back]").first().click().catch(() => {});
  await page.waitForTimeout(400);
  await page.locator("[data-testid=helloo-bottom-bar] button[data-kind]").first().click();
  await page.getByTestId("social-composer").waitFor({ timeout: 5000 });
  assert.deepEqual(errors, []);
  await context.close();
});

// 15 Dec (the founder): "allow me to see who watched it, liked it, messaged
// on it … and I can highlight the story which shows in my profile with its
// own tag". Someone's status: a reply box and a heart, and watching it is
// told to its owner. Yours: Seen by (views, likes, replies) and Highlight.
test("status: reply and like someone's, see who watched yours, highlight it", async () => {
  const { context, page, errors, sent } = await open({ side: "self" });
  const ME = { accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, side: "self", verified: true };
  const mineItem = post("s-me", ME, "Sunday at the farm", { story: true, mine: true, expiresAt: new Date(Date.now() + 864e5).toISOString() });
  const raviItem = post("s-ravi", RAVI, "New shop opening", { story: true, expiresAt: new Date(Date.now() + 864e5).toISOString() });
  const fulfil = (route, o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
  await context.route(/\/api\/social\/stories(\?|$)/, (route) => fulfil(route, { people: [{ author: ME, mine: true, items: [mineItem], last: NOW }, { author: RAVI, mine: false, items: [raviItem], last: NOW }] }));
  await context.route("**/api/social/stories/s-me/viewers**", (route) => fulfil(route, { count: 3, likes: 2, replies: 1, viewers: [
    { who: RAVI, at: NOW, liked: true, likedAt: NOW, replies: [{ text: "Looks so peaceful!", at: NOW }] },
    { who: Object.assign({}, KAKA, { side: "self", handle: undefined, name: "Priya Shah" }), at: NOW, liked: true, likedAt: NOW, replies: [] },
    { who: { accountId: "acc-n", gloobalId: "GLNEHAXXXXXX", name: "Neha Gupta", side: "self", verified: true }, at: NOW, liked: false, replies: [] }] }));
  await context.route(/\/api\/social\/highlights\/(?!h1|item)[^/?]+/, (route) => fulfil(route, { highlights: [{ id: "h1", title: "Travel", count: 4, cover: { id: "c", kind: "photo", url: pic("T", 200) } }] }));
  await context.route("**/api/social/highlights/h1**", (route) => { sent.push({ path: "/api/social/highlights/h1", body: JSON.parse(route.request().postData() || "{}") }); return fulfil(route, { highlight: { id: "h1", title: "Travel" } }); });
  await page.reload();
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL Soocial"]').click();
  await page.getByTestId("social-status").first().waitFor({ timeout: 10000 });

  // Someone else's: watching it is told, a heart, a reply.
  await page.getByTestId("social-status").nth(1).click();
  await page.getByTestId("social-status-reply-bar").waitFor({ timeout: 5000 });
  await page.waitForTimeout(400);
  assert.ok(sent.some((x) => x.path === "/api/social/stories/s-ravi/seen"), "watching tells its owner");
  await page.getByTestId("social-status-like").click();
  assert.equal(await page.getByTestId("social-status-like").getAttribute("aria-pressed"), "true");
  assert.ok(sent.some((x) => x.path === "/api/social/posts/s-ravi/like" && x.body.on === true));
  await page.getByTestId("social-status-reply").click();
  assert.equal(await page.getByTestId("social-status-viewer").getAttribute("data-paused"), "yes", "typing holds the status");
  await page.getByTestId("social-status-reply").fill("All the best!");
  await shot(page, "status-reply");
  await page.getByTestId("social-status-send").click();
  await page.waitForTimeout(400);
  assert.ok(sent.some((x) => x.path === "/api/social/posts/s-ravi/comments" && x.body.text === "All the best!"));
  await page.getByTestId("social-status-close").click();

  // Yours: Seen by, then the list.
  await page.getByTestId("social-status").first().click();
  await page.getByTestId("social-status-own-bar").waitFor({ timeout: 5000 });
  assert.equal(await page.getByTestId("social-status-reply-bar").count(), 0, "no reply box on your own");
  await page.waitForFunction(() => /Seen by 3/.test(document.querySelector("[data-testid=social-status-seen]").innerText), null, { timeout: 5000 });
  // Opened for the first time since those likes: a heart floats up for each.
  await page.getByTestId("social-status-hearts").waitFor({ timeout: 3000 });
  assert.equal(await page.getByTestId("social-status-hearts").getAttribute("data-count"), "2");
  await page.waitForTimeout(700);
  await shot(page, "status-hearts");
  assert.ok(!sent.some((x) => x.path === "/api/social/stories/s-me/seen"), "your own view is not counted");
  await shot(page, "status-own");
  await page.getByTestId("social-status-seen").click();
  await page.getByTestId("social-status-viewers").waitFor();
  assert.equal(await page.getByTestId("social-status-viewer-row").count(), 3);
  assert.equal(await page.getByTestId("social-status-viewer-liked").count(), 2);
  assert.match(await page.getByTestId("social-status-viewer-reply").first().innerText(), /Looks so peaceful/);
  assert.equal(await page.getByTestId("social-status-viewer").getAttribute("data-paused"), "yes");
  await shot(page, "status-seen-by");
  await page.goBack();
  await page.getByTestId("social-status-viewers").waitFor({ state: "detached", timeout: 5000 });

  // Highlight it: into one you have, or a new one with its own name.
  await page.getByTestId("social-status-highlight").click();
  await page.getByTestId("social-add-highlight").waitFor();
  await page.getByTestId("social-add-highlight-to").first().waitFor();
  await page.getByTestId("social-add-highlight-name").fill("Farm life");
  await shot(page, "status-highlight");
  await page.getByTestId("social-add-highlight-new").locator("button").click();
  await page.waitForTimeout(400);
  const made = sent.find((x) => x.path === "/api/social/highlights");
  assert.deepEqual([made.body.title, made.body.stories], ["Farm life", ["s-me"]]);
  await page.getByTestId("social-status-highlight").click();
  await page.getByTestId("social-add-highlight-to").first().click();
  await page.waitForTimeout(400);
  assert.ok(sent.some((x) => x.path === "/api/social/highlights/h1" && x.body.add === "s-me"));
  // Opened again with no new likes: no hearts.
  await page.getByTestId("social-status-close").click();
  await page.getByTestId("social-status").first().click();
  await page.getByTestId("social-status-own-bar").waitFor({ timeout: 5000 });
  await page.waitForTimeout(800);
  assert.equal(await page.getByTestId("social-status-hearts").count(), 0, "the same likes float up only once");
  assert.deepEqual(errors, []);
  await context.close();
});

// ── Boosting a post (15 Dec 2026, the founder: "add a boost post on Soocial
// with a location filter", a fixed price, money to the people who see it).
const ME_CARD = { accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, side: "self", verified: true };
const TERMS = { available: true, currency: "INR", price: 0.5, min: 50, max: 100000, packs: [100, 250, 500, 1000], days: [1, 3, 7, 14], km: [2, 5, 10, 25, 50], country: "IN", places: true };
async function soocialAgain(page) {
  await page.reload();
  await page.getByTestId("helloo-bottom-bar").waitFor({ timeout: 20000 });
  await page.waitForTimeout(600);
  await page.locator('[data-testid=helloo-bottom-bar] button[aria-label="GLOOBAL Soocial"]').click({ timeout: 8000 });
  await page.getByTestId("social-home").waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
}
test("boost: pick who (a state, by name), a pack and days, approve with the PIN; then how it is going", async () => {
  const { context, page, errors, sent } = await open({ side: "self" });
  const fulfil = (route, o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
  let made = null;
  await context.route(/\/api\/social\/(feed|boost)/, async (route) => {
    const r = route.request(); const u = new URL(r.url()); const p = u.pathname;
    if (p === "/api/social/feed") return fulfil(route, { posts: [post("mine1", ME_CARD, "Our new shop in Alwar is open", { mine: true })], end: true });
    if (p === "/api/social/boost/terms") return fulfil(route, TERMS);
    if (p.startsWith("/api/social/boost/post/")) return fulfil(route, { boost: made, terms: TERMS });
    if (p === "/api/social/boost/places") return fulfil(route, { places: u.searchParams.get("kind") === "state" ? [{ id: "IN.24", name: "Rajasthan" }, { id: "IN.10", name: "Haryana" }] : [{ id: "IN-3987", name: "Alwar", state: "Rajasthan" }] });
    if (p === "/api/social/boost/audience") { sent.push({ path: p, query: u.search }); return fulfil(route, { people: u.searchParams.get("kind") === "state" ? 184000 : 4200 }); }
    if (p === "/api/social/boost" && r.method() === "POST") {
      const b = JSON.parse(r.postData() || "{}"); sent.push({ path: p, body: b });
      made = { id: "bst1", post: "mine1", status: "active", currency: "INR", price: 0.5, budget: b.budget, spent: 171, left: b.budget - 171, people: 342, follows: 58, days: b.days, endsAt: new Date(Date.now() + 4 * 864e5).toISOString(), label: "in Rajasthan", kind: "state", towns: [{ town: "Jaipur", people: 246 }, { town: "Alwar", people: 61 }, { town: "Ajmer", people: 35 }], buyers: 9, bought: 2340 };
      return fulfil(route, { boost: made });
    }
    if (p === "/api/social/boost/bst1" && r.method() === "POST") { const b = JSON.parse(r.postData() || "{}"); sent.push({ path: p, body: b }); made = Object.assign({}, made, { status: b.action === "pause" ? "paused" : b.action === "end" ? "ended" : "active" }); return fulfil(route, { boost: made }); }
    return route.fallback();
  });
  await soocialAgain(page);
  await page.getByTestId("social-post").first().getByRole("button", { name: "More" }).click();
  await shot(page, "boost-1-menu");
  await page.getByText("Boost post", { exact: true }).click();
  await page.getByTestId("social-boost-place").waitFor({ timeout: 8000 });
  await page.getByTestId("social-boost-kind-state").click();
  await page.getByTestId("social-boost-search").fill("raj");
  await page.getByTestId("social-boost-found").first().click();
  await page.waitForFunction(() => /1,84,000|184,000|184K|184k/.test(document.querySelector("[data-testid=social-boost-reach]")?.innerText || ""), null, { timeout: 5000 });
  assert.ok(sent.some((x) => x.path === "/api/social/boost/audience" && /kind=state/.test(x.query) && /states=IN\.24/.test(x.query)));
  await shot(page, "boost-2-state");
  await page.getByTestId("social-boost-next").locator("button").click();
  await page.getByTestId("social-boost-pay").waitFor();
  assert.match(await page.getByTestId("social-boost-price").innerText(), /0\.50/);
  await page.getByTestId("social-boost-pack-250").click();
  await page.getByTestId("social-boost-days-7").click();
  assert.match(await page.getByTestId("social-boost-summary").innerText(), /Up to 500 people · 7 days/);
  await page.getByTestId("social-boost-other").fill("20");
  assert.match(await page.getByTestId("social-boost-summary").innerText(), /smallest boost/i, "under ₹50 says so");
  assert.equal(await page.getByTestId("social-boost-go").locator("button").isDisabled(), true);
  await page.getByTestId("social-boost-other").fill("");
  await page.getByTestId("social-boost-pack-250").click();
  await page.getByTestId("social-boost-pin").click();
  await page.getByTestId("social-boost-pin-sheet").waitFor();
  // (16 Dec) Keys in order by default; the corner switch shuffles them and is remembered.
  const order = () => page.locator("[data-testid=pin-keys] [data-testid^=pin-key-]").evaluateAll((els) => els.map((e) => e.textContent).join(""));
  assert.equal(await page.getByTestId("pin-keys").getAttribute("data-shuffled"), "no");
  assert.equal(await order(), "1234567890");
  await shot(page, "pin-1-in-order");
  await page.getByTestId("pin-shuffle").click();
  assert.equal(await page.getByTestId("pin-keys").getAttribute("data-shuffled"), "yes");
  const mixed = await order();
  assert.notEqual(mixed, "1234567890");
  assert.equal([...mixed].sort().join(""), "0123456789");
  assert.equal(await page.evaluate(() => localStorage.getItem("gloobal.pin.shuffle.v1")), "on");
  await page.locator(`[data-testid=pin-key-${mixed[4]}]`).click();
  assert.equal(await page.locator(`[data-testid=pin-key-${mixed[4]}]`).evaluate((e) => getComputedStyle(e).transform), "none", "a pressed key doesn't move");
  await shot(page, "pin-2-shuffled");
  await page.getByTestId("pin-delete").click();
  await page.keyboard.type("135791");
  await page.getByTestId("social-boost-pin-sheet").waitFor({ state: "detached" });
  await shot(page, "boost-3-pay");
  await page.getByTestId("social-boost-go").locator("button").click();
  await page.getByTestId("social-boost-stats").waitFor({ timeout: 5000 });
  const body = sent.find((x) => x.path === "/api/social/boost").body;
  assert.deepEqual([body.post, body.kind, body.states, body.budget, body.days, body.pin], ["mine1", "state", ["IN.24"], 250, 7, "135791"]);
  assert.equal(await page.getByTestId("social-boost-town").count(), 3);
  assert.match(await page.getByTestId("social-boost-bought").innerText(), /9 people paid you after[\s\S]*2,340/);
  await shot(page, "boost-4-stats");
  await page.getByTestId("social-boost-pause").click();
  await page.waitForFunction(() => /Paused/.test(document.querySelector("[data-testid=social-boost-status]")?.innerText || ""));
  assert.ok(sent.some((x) => x.path === "/api/social/boost/bst1" && x.body.action === "pause"));
  assert.deepEqual(errors, []);
  await context.close();
});
test("boost: someone it is meant for sees it marked, and is paid for watching it to the end", async () => {
  const { context, page, errors } = await open({ side: "self" });
  const fulfil = (route, o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
  const calls = [];
  await context.route(/\/api\/social\/feed/, (route) => fulfil(route, { posts: [post("bp1", RAVI, "Ravi's tea stall, 2 km from you", { boost: { id: "bst9", price: 0.5, currency: "INR", seconds: 1, label: "near you" } })], end: true }));
  await context.route("**/api/ads/**", (route) => { const p = new URL(route.request().url()).pathname; calls.push(p); return fulfil(route, p.endsWith("/start") ? { seconds: 1, price: 0.5, currency: "INR" } : { paid: true, amount: 0.5, currency: "INR" }); });
  await soocialAgain(page);
  await page.getByTestId("social-boosted").waitFor({ timeout: 8000 });
  assert.match(await page.getByTestId("social-boosted").innerText(), /Boosted · near you/);
  await shot(page, "boost-5-viewer");
  await page.waitForFunction(() => document.querySelector("[data-testid=social-boost-earn]")?.dataset.state === "paid", null, { timeout: 8000 });
  assert.deepEqual(calls, ["/api/ads/bst9/start", "/api/ads/bst9/claim"]);
  assert.match(await page.getByTestId("social-boost-earn").innerText(), /added/);
  await shot(page, "boost-6-paid");
  assert.deepEqual(errors, []);
  await context.close();
});

test("a shop's post in the feed has Shop, which opens its price list; never on my own or a person's", async () => {
  const { context, page, errors } = await open({ side: "self" });
  const fulfil = (route, o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
  await context.route(/\/api\/social\/feed/, (route) => fulfil(route, { posts: [post("ks1", KAKA, "Plum cakes, fresh at 5"), post("rv1", RAVI, "Morning walk"), post("me1", ME_CARD, "Mine", { mine: true })], end: true }));
  await soocialAgain(page);
  await page.getByTestId("social-post-shop").first().waitFor({ timeout: 8000 });
  assert.equal(await page.getByTestId("social-post-shop").count(), 1, "only the shop's post");
  await shot(page, "shop-button");
  await page.getByTestId("social-post-shop").click();
  await page.waitForTimeout(800);
  assert.deepEqual(errors, []);
  await context.close();
});
test("Me → My money: money in and out, every item by day, In / Out, and a boost opens its numbers", async () => {
  const reach = { currency: "INR", people: { price: 2, closed: false }, business: { price: 2, closed: false }, calls: { price: 0 }, allowed: [], month: { earned: 40, gaveBack: 0, payers: 2, turnedAway: 0, watched: 12.5 } };
  const earnings = { currency: "INR", month: "2026-12", total: 40, gaveBack: 0, rows: [{ person: { accountId: "acc-r", gloobalId: RAVI.gloobalId, name: "Ravi Kumar" }, amount: 40, messages: 4, gaveBack: 0 }],
    watched: { total: 12.5, ads: 2.5, boosts: 10, rows: [{ amount: 0.5, at: NOW, boost: true, title: "Our new shop in Alwar is open", post: "p1", from: { name: "Kaka Bakery", handle: "kaka.bakery" } }, { amount: 2.5, at: NOW, boost: false, title: "Diwali sale at Meena's", post: "", from: null }] },
    spent: { total: 171, people: 342, buyers: 9, bought: 2340, rows: [{ id: "bst1", title: "Our new shop in Alwar is open", boost: true, post: "mine1", spent: 171, budget: 250, people: 342, status: "active", follows: 58, buyers: 9, bought: 2340, label: "in Rajasthan" }] } };
  const { context, page, errors } = await open({ side: "self", me: { reach, earnings } });
  assert.match(await page.getByTestId("helloo-me-earned").innerText(), /52\.5/);
  await page.getByTestId("helloo-me-earned").click();
  await page.getByTestId("helloo-money").waitFor({ timeout: 8000 });
  assert.match(await page.getByTestId("helloo-money-in").innerText(), /\+52\.5/);
  assert.match(await page.getByTestId("helloo-money-out").innerText(), /−171[\s\S]*brought back[\s\S]*\+2,340/);
  assert.equal(await page.getByTestId("helloo-money-row").count(), 4, "Ravi, two watched, one boost");
  assert.match(await page.locator("[data-testid=helloo-money-row][data-kind=out-boost]").innerText(), /342 watched · 9 paid you 2,340[\s\S]*−171/);
  await shot(page, "money-1-all");
  await page.getByTestId("helloo-money-only-in").locator("button").click();
  assert.equal(await page.getByTestId("helloo-money-row").count(), 3);
  await page.getByTestId("helloo-money-only-out").locator("button").click();
  assert.equal(await page.getByTestId("helloo-money-row").count(), 1);
  await shot(page, "money-2-out");
  await context.route(/\/api\/social\/(posts\/mine1|boost)/, (route) => { const p = new URL(route.request().url()).pathname; return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(p.startsWith("/api/social/boost/post/") ? { success: true, boost: { id: "bst1", post: "mine1", status: "active", currency: "INR", price: 0.5, budget: 250, spent: 171, left: 79, people: 342, follows: 58, days: 7, endsAt: new Date(Date.now() + 3 * 864e5).toISOString(), label: "in Rajasthan", towns: [], buyers: 9, bought: 2340 }, terms: TERMS } : p === "/api/social/boost/terms" ? Object.assign({ success: true }, TERMS) : { success: true, post: post("mine1", ME_CARD, "Our new shop in Alwar is open", { mine: true }) }) }); });
  await page.getByTestId("helloo-money-row").click();
  await page.getByTestId("social-boost-stats").waitFor({ timeout: 8000 });
  assert.deepEqual(errors, []);
  await context.close();
});

test("Me → Privacy has Shuffle PIN keys, off until turned on", async () => {
  const reach = { currency: "INR", people: { price: 2, closed: false }, business: { price: 2, closed: false }, calls: { price: 0 }, allowed: [], month: { earned: 0, gaveBack: 0, payers: 0, turnedAway: 0, watched: 0 } };
  const { context, page, errors } = await open({ side: "self", me: { reach, earnings: { currency: "INR", total: 0, gaveBack: 0, rows: [] } } });
  await page.getByText("Privacy", { exact: true }).first().click();
  const sw = page.getByTestId("security-pin-shuffle-switch");
  await sw.waitFor({ timeout: 8000 });
  assert.equal(await sw.getAttribute("aria-checked"), "false");
  await sw.click();
  assert.equal(await sw.getAttribute("aria-checked"), "true");
  assert.equal(await page.evaluate(() => localStorage.getItem("gloobal.pin.shuffle.v1")), "on");
  await shot(page, "pin-3-privacy");
  assert.deepEqual(errors, []);
  await context.close();
});
