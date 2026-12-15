// Recents, in a real browser (14 Dec 2026): Helloo as built against a fake
// server. The founder: missed calls kept showing after they were seen; time
// on voice and video wanted properly; the calendar at the right of Missed,
// with a contacts button beside it.
//
//   node --test tests/calls-recents-browser.test.mjs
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


const H = 3600e3;
const now = Date.now();
const ravi = { accountId: "acc-c", gloobalId: "GLRAVIXXXXXX", name: "Ravi Kumar", countryIso: "IN", side: "self" };
const meena = { accountId: "acc-d", gloobalId: "GLMEENAXXXXX", name: "Meena Rao", countryIso: "IN", side: "self" };
// Seen two hours ago: the missed call at -5h was seen, the one at -1h is new.
const SEEN = now - 2 * H;
const CALLS = [
  { id: "k1", person: ravi, direction: "in", video: false, status: "missed", seconds: 0, at: new Date(now - 1 * H).toISOString() },
  { id: "k2", person: meena, direction: "out", video: true, status: "ended", seconds: 125, at: new Date(now - 3 * H).toISOString() },
  { id: "k3", person: ravi, direction: "in", video: false, status: "ended", seconds: 300, at: new Date(now - 4 * H).toISOString() },
  { id: "k4", person: ravi, direction: "in", video: true, status: "missed", seconds: 0, at: new Date(now - 5 * H).toISOString() },
  { id: "k5", person: meena, direction: "out", video: false, status: "cancelled", seconds: 0, at: new Date(now - 6 * H).toISOString() },
  { id: "k6", person: meena, direction: "out", video: false, status: "ended", seconds: 45, at: new Date(now - 26 * H).toISOString() },
];

// A chat kept private, with a long voice call and a video call on it.
const sunil = { accountId: "acc-e", gloobalId: "GLSUNILXXXXX", name: "Sunil Verma", countryIso: "IN", side: "self" };
const PRIVATE_CHATS = [{ id: "p1", side: "self", person: sunil, private: true, lastAt: new Date(now - 2 * H).toISOString(), last: { from: "acc-e", kind: "text", preview: "…" }, unread: 0 }];
const PRIVATE_CALLS = [
  { id: "q1", chatId: "p1", person: sunil, direction: "in", video: false, status: "ended", seconds: 900, at: new Date(now - 2 * H).toISOString() },
  { id: "q2", chatId: "p1", person: sunil, direction: "out", video: true, status: "ended", seconds: 600, at: new Date(now - 2.5 * H).toISOString() },
  { id: "q3", chatId: "p1", person: sunil, direction: "in", video: false, status: "missed", seconds: 0, at: new Date(now - 0.5 * H).toISOString() },
];
async function openCalls({ privateCalls = false, contacts = [] } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 }, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  await context.route(`${API_ORIGIN}/api/helloo/**`, (route) => {
    const p = new URL(route.request().url()).pathname;
    const j = (o) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Object.assign({ success: true }, o)) });
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }] });
    if (p === "/api/helloo/chats") return j({ chats: privateCalls ? PRIVATE_CHATS : [] });
    if (p === "/api/helloo/calls") return j({ calls: privateCalls ? CALLS.concat(PRIVATE_CALLS) : CALLS });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    return j({ asks: [], prices: {}, blocked: [], invites: [], contacts, shops: [], messages: [], more: false });
  });
  await context.route("**/api/ads/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, currency: "INR", price: 2, topics: [], allTopics: ["food"], priceMin: 1, priceMax: 50, today: { count: 0, cap: 20, earned: 0 }, month: { earned: 0 }, rows: [], ad: null, why: "none", hashtags: [] }) }));
  await context.route("**/api/social/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: [], stories: [], people: [], tags: [], items: [] }) }));
  await context.route(`${ORIGIN}/**`, (route) => {
    const u = new URL(route.request().url());
    let f = path.join(DIST, decodeURIComponent(u.pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 90 * 864e5 })).toString("base64url") + ".sig";
  await context.addInitScript(({ A, token, SEEN }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency, accountId: "acc-a" }, phoneNumber: A.mobileNumber, token, savedAt: Date.now(), loggedInAt: new Date().toISOString(), biometricEnrolled: false }));
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1");
    localStorage.setItem("gloobal.hasRegistered.v1", "1");
    if (!sessionStorage.getItem("calls-test-opened")) { sessionStorage.setItem("calls-test-opened", "1"); localStorage.setItem("helloo.callsSeenAt.v1", String(SEEN)); }
  }, { A, token, SEEN });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-calls-chips").waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  return { context, page, errors };
}
const rows = (page) => page.evaluate(() => Array.from(document.querySelectorAll("[data-testid=helloo-call-row]")).map((r) => ({ missed: r.dataset.missed, fresh: r.dataset.new, name: getComputedStyle(r.nextElementSibling.firstElementChild).color })));

test("a missed call already seen is not counted again; a new one is red and counted", async () => {
  const { context, page, errors } = await openCalls();
  const list = await rows(page);
  assert.equal(list.filter((r) => r.missed === "1").length, 2);
  assert.equal(list.filter((r) => r.fresh === "1").length, 1, "only the call after the last look is new");
  const [fresh, old] = [list.find((r) => r.fresh === "1"), list.find((r) => r.missed === "1" && r.fresh === "0")];
  assert.notEqual(fresh.name, old.name, "a seen missed call's name is not red like a new one");
  assert.equal(await page.getByTestId("helloo-calls-missed-chip").getAttribute("data-new"), "1");
  assert.match(await page.getByTestId("helloo-calls-missed-chip").innerText(), /Missed\s*1/);
  await shot(page, "calls-1");
  // Away and back: the new one has been seen now.
  await page.getByRole("button", { name: "Messages", exact: true }).first().click();
  await page.waitForTimeout(300);
  await page.getByRole("button", { name: "Calls", exact: true }).first().click();
  await page.getByTestId("helloo-calls-chips").waitFor();
  await page.waitForTimeout(300);
  assert.equal((await rows(page)).filter((r) => r.fresh === "1").length, 0);
  assert.equal(await page.getByTestId("helloo-calls-missed-chip").getAttribute("data-new"), "0");
  assert.doesNotMatch(await page.getByTestId("helloo-calls-missed-chip").innerText(), /\d/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("time on calls: an icon in the filters' row opens it; voice and video apart; its own Today / Week / Month / All", async () => {
  const { context, page, errors } = await openCalls();
  assert.equal(await page.getByTestId("helloo-call-stats").count(), 0, "nothing of it on the list itself");
  await page.getByTestId("helloo-calls-stats").getByRole("button").click();
  await page.getByTestId("helloo-call-stats").waitFor();
  assert.equal(await page.getByRole("tab", { name: "Week", exact: true }).getAttribute("aria-selected"), "true", "opens on the week");
  await page.getByRole("tab", { name: "All", exact: true }).click();
  // Voice 300 + 45 = 5m 45s; video 125 = 2m 5s; 7m 50s in all.
  assert.match(await page.getByTestId("helloo-stats-total").innerText(), /7:50|7m 50s|00:07:50/);
  assert.match(await page.getByTestId("helloo-stats-voice").innerText(), /5:45|5m 45s/);
  assert.match(await page.getByTestId("helloo-stats-video").innerText(), /2:05|2m 05s|2m 5s/);
  const val = (id) => page.getByTestId(id).locator("[data-value]").innerText();
  assert.equal(await val("helloo-stats-made"), "3");
  assert.match(await page.getByTestId("helloo-stats-made").innerText(), /2 picked up · 1 no answer/);
  assert.equal(await val("helloo-stats-answered"), "1");
  assert.equal(await val("helloo-stats-missed"), "2");
  assert.match(await page.getByTestId("helloo-stats-voice").innerText(), /2 calls/);
  assert.match(await page.getByTestId("helloo-stats-video").innerText(), /1 call/);
  assert.match(await page.getByTestId("helloo-stats-average").innerText(), /Longest 5m · Ravi/);
  // Voice and video in the same list, below the calls.
  const order = await page.evaluate(() => Array.from(document.querySelectorAll("[data-testid^=helloo-stats-]")).map((e) => e.dataset.testid).filter((t) => /made|answered|missed|voice|video|average/.test(t)));
  assert.deepEqual(order, ["helloo-stats-made", "helloo-stats-answered", "helloo-stats-missed", "helloo-stats-voice", "helloo-stats-video", "helloo-stats-average"]);
  await shot(page, "calls-2");
  // Short: the whole of it fits on one phone screen, nothing to scroll for.
  const tallest = await page.evaluate(() => document.querySelector("[data-testid=helloo-call-stats]").getBoundingClientRect().height);
  assert.ok(tallest < 700, `the view is ${tallest}px tall`);
  await shot(page, "calls-2");
  const people = await page.getByTestId("helloo-stats-person").allInnerTexts();
  assert.equal(people.length, 2);
  assert.match(people[0], /Ravi/, "most time first");
  // Another span changes the picture, not the list under it.
  await page.getByRole("tab", { name: "Today", exact: true }).click();
  assert.equal(await page.getByRole("tab", { name: "Today", exact: true }).getAttribute("aria-selected"), "true");
  await page.goBack();
  await page.getByTestId("helloo-call-stats").waitFor({ state: "detached" });
  assert.equal(await page.getByTestId("helloo-call-row").count(), 6, "the list kept every call");
  assert.deepEqual(errors, []);
  await context.close();
});

test("time on calls, contacts and the calendar sit at the right of the Missed row; contacts opens the list", async () => {
  const { context, page, errors } = await openCalls();
  const [chip, stats, contacts, cal] = await Promise.all(["helloo-calls-missed-chip", "helloo-calls-stats", "helloo-calls-contacts", "helloo-calls-calendar"].map((id) => page.getByTestId(id).boundingBox()));
  for (const b of [stats, contacts, cal]) assert.ok(Math.abs((b.y + b.height / 2) - (chip.y + chip.height / 2)) < 8, "on the same row as Missed");
  assert.ok(stats.x > chip.x && contacts.x > stats.x && cal.x > contacts.x, "Missed, then time on calls, contacts, the calendar");
  assert.ok(cal.x + cal.width > 330, "the calendar at the right edge");
  await page.getByTestId("helloo-calls-contacts").getByRole("button").click();
  await page.getByPlaceholder(/Search|Name|ID/i).first().waitFor({ timeout: 10000 });
  assert.equal(await page.getByTestId("helloo-calls-chips").count(), 0, "left Calls for the contacts list");
  assert.deepEqual(errors, []);
  await context.close();
});

test("calls on a private chat stay out: no row, no missed count, no time in Time on calls", async () => {
  const { context, page, errors } = await openCalls({ privateCalls: true });
  assert.equal(await page.getByTestId("helloo-call-row").count(), 6, "only the everyday calls are listed");
  assert.doesNotMatch(await page.locator("body").innerText(), /Sunil/);
  assert.equal(await page.getByTestId("helloo-calls-missed-chip").getAttribute("data-new"), "1", "the private missed call is not counted");
  await page.getByTestId("helloo-calls-stats").getByRole("button").click();
  await page.getByRole("tab", { name: "All", exact: true }).click();
  assert.match(await page.getByTestId("helloo-stats-total").innerText(), /7:50|7m 50s|00:07:50/, "no private minutes in the total");
  assert.match(await page.getByTestId("helloo-stats-voice").innerText(), /5:45|5m 45s/);
  assert.match(await page.getByTestId("helloo-stats-video").innerText(), /2:05|2m 05s|2m 5s/);
  assert.equal(await page.getByTestId("helloo-stats-missed").locator("[data-value]").innerText(), "2");
  assert.doesNotMatch(await page.getByTestId("helloo-call-stats").innerText(), /Sunil/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("the round button follows the side: the dial on Calls, + on Messages, search on GLOOBAL बाज़ार", async () => {
  const { context, page, errors } = await openCalls();
  const fab = page.getByTestId("helloo-new-chat");
  assert.equal(await fab.getAttribute("data-kind"), "dial");
  assert.equal(await fab.getAttribute("aria-label"), "Dial a GLOOBAL ID");
  await shot(page, "fab-calls");
  await fab.click();
  await page.getByTestId("helloo-dial-screen").waitFor({ timeout: 10000 });
  await page.goBack();
  await page.getByTestId("helloo-dial-screen").waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Messages", exact: true }).first().click();
  await page.waitForTimeout(300);
  assert.equal(await fab.getAttribute("data-kind"), "plus");
  // Ads & Earn sits under the बाज़ार button: there it searches the बाज़ार.
  await page.getByRole("button", { name: "GLOOBAL बाज़ार", exact: true }).first().click();
  await page.getByTestId("helloo-bazaar-earn").click();
  await page.waitForTimeout(800);
  assert.equal(await fab.getAttribute("data-kind", { timeout: 5000 }), "search");
  await shot(page, "fab-earn");
  await fab.click();
  const box = page.getByTestId("helloo-bazaar-find");
  await box.waitFor({ timeout: 10000 });
  await page.waitForTimeout(300);
  assert.equal(await box.evaluate((el) => document.activeElement === el), true, "the search box is ready to type in");
  assert.deepEqual(errors, []);
  await context.close();
});

// 15 Dec (the founder): "when I type any symbols the list comes, but when I
// scroll it we should hide the dial pad". Scrolling the matches puts the pad
// away and the list takes its room; "Dial" or a tap on the box brings it back.
test("dial: scrolling the people who match puts the pad away; Dial brings it back", async () => {
  const people = ["Asha", "Bhavna", "Chetan", "Deepa", "Farhan", "Gita"].map((n, i) => ({ id: `c${i}`, accountId: `acc-p${i}`, gloobalId: "+" + "○×●■=−"[i] + "○○○○○○○○○○", name: `${n} Sharma`, countryIso: "IN", side: "self", saved: true }));
  const { context, page, errors } = await openCalls({ contacts: people });
  await page.getByTestId("helloo-new-chat").click();
  await page.getByTestId("helloo-dial-screen").waitFor({ timeout: 10000 });
  const mode = page.getByTestId("helloo-dial-mode-id");
  if (await mode.count()) await mode.click();
  await page.getByRole("button", { name: "Symbol +" }).first().click();
  await page.getByTestId("helloo-dial-near-row").first().waitFor({ timeout: 5000 });
  assert.equal(await page.getByTestId("helloo-dial-near-row").count(), 6);
  assert.equal(await page.getByTestId("helloo-dial-pad").count(), 1, "the pad is there while typing");
  await shot(page, "dial-list-pad");
  const list = page.getByTestId("helloo-dial-list");
  const box = await list.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, 120);
  await page.getByTestId("helloo-dial-pad").waitFor({ state: "detached", timeout: 3000 });
  assert.equal(await page.getByTestId("helloo-dial-pad-back").count(), 0, "one dial button: the app's own");
  const grown = await list.boundingBox();
  assert.ok(grown.height > box.height + 60, `the list takes the pad's room (${box.height} → ${grown.height})`);
  await page.waitForTimeout(300);
  await shot(page, "dial-list-scrolled");
  const fab = page.getByTestId("helloo-new-chat");
  assert.equal(await fab.getAttribute("aria-label"), "Show the dial");
  await fab.click();
  await page.getByTestId("helloo-dial-pad").waitFor({ timeout: 3000 });
  assert.equal(await page.getByTestId("helloo-dial-near-row").count(), 6, "what you typed is kept");
  // The header: Mobile or GLOOBAL ID, and contacts at the top right.
  const [head, mob, id, con] = await Promise.all(["helloo-dial-head", "helloo-dial-mode-mobile", "helloo-dial-mode-id", "helloo-dial-contacts"].map((t) => page.getByTestId(t).boundingBox()));
  assert.ok(con.x + con.width > 330 && Math.abs(con.y - head.y) < 12, "contacts at the top right");
  const mark = await page.getByTestId("helloo-dial-mark").boundingBox();
  assert.ok(mark.y + mark.height <= mob.y && mark.y + mark.height <= id.y, "the words sit above the Mobile and dial icons");
  assert.equal(await page.getByTestId("helloo-dial-mode-mobile").getAttribute("aria-label"), "Mobile number");
  await shot(page, "dial-header");
  await page.getByTestId("helloo-dial-mode-mobile").click();
  await page.getByTestId("helloo-dial-numbers").waitFor({ timeout: 3000 });
  await shot(page, "dial-header-mobile");
  await page.getByTestId("helloo-dial-contacts").click();
  await page.getByTestId("helloo-dial-screen").waitFor({ state: "detached", timeout: 5000 });
  assert.deepEqual(errors, []);
  await context.close();
});
