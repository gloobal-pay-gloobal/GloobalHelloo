// Business chat in a real browser (29 Dec 2026): Helloo as built
// (gloobal-helloo-preview/dist) against a stand-in for GLOOBAL's
// /api/helloo/business routes (server/lib/hellooBusiness.js, tested on its
// own in gloobalv3 tests/helloo-business.test.mjs).
//   - The owner, on the shop's side: Me → Business chat; picks "Your system
//     first" (refused until there is a key), makes a key (the secret shown
//     once), saves the web address, sends a test, adds Priya by GLOOBAL ID.
//   - The shop inbox: a chat waiting for a person; Take over, reply, a note
//     for the team, Give back.
//   - A team member: Me → Shop inbox opens straight into that shop's inbox.
//   - The customer: the shop's assistant is labelled, a person's reply has
//     their name, the pay card opens GLOOBAL's pay sheet with the amount, and
//     "Talk to a person" asks for one.
//
//   node --test tests/business-chat-browser.test.mjs
//   SHOTS=/some/folder node --test tests/business-chat-browser.test.mjs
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
function stand() {
  const s = {
    calls: [],
    business: { shop: { id: "acc-a", name: "Rasoi Ghar" }, owner: true, mode: "people", handover: { ask: true, stuck: true, money: true }, events: { message: true, payment: true, handover: true }, away: "", stats: { chatsToday: 6, bySystemToday: 0, waiting: 1 }, team: [], key: null, webhookUrl: "", lastDelivery: null, deliveries: [] },
    chats: [
      { chat: "c1", customer: { id: "cu_1", name: "Ananya Rao" }, handler: "waiting", person: "", reason: "asked", since: ago(2), last: { text: "Can I talk to someone? I want to change my address", fromShop: false, at: ago(2) } },
      { chat: "c2", customer: { id: "cu_2", name: "Kabir Mehta" }, handler: "system", person: "", reason: "", since: ago(9), last: { text: "Your order leaves in 10 minutes 🛵", fromShop: true, at: ago(9) } },
    ],
    thread: { mine: false, notes: [], messages: [
      { id: "m1", from: "customer", kind: "text", text: "Hi! Is the veg thali available now?", at: ago(6) },
      { id: "m2", from: "shop", kind: "text", text: "Yes! The veg thali is ready now — ₹180. Shall I add one?", by: { kind: "system", name: "" }, at: ago(6) },
      { id: "m3", from: "shop", kind: "text", text: "Pay 360 INR · 2 veg thalis", by: { kind: "system", name: "" }, ask: { amount: 360, currency: "INR", note: "2 veg thalis" }, at: ago(5) },
      { id: "m4", from: "customer", kind: "text", text: "Can I talk to someone? I want to change my address", at: ago(2) },
    ] },
  };
  return s;
}

async function open({ side = "shop", team = [], customer = false, fail = "" } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: Number(process.env.VW) || 360, height: Number(process.env.VH) || 780 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { ws.onMessage(() => {}); });
  const s = stand();
  s.fail = fail;
  const shopPerson = { accountId: "acc-shop", gloobalId: "GL-RASOI", name: "Rasoi Ghar", handle: "rasoi.ghar", countryIso: "IN", side: "shop", kind: "shop", badge: 1 };
  const now = new Date().toISOString();
  const custMsgs = [
    { id: "x1", chatId: "chat-rasoi", from: "acc-a", kind: "text", text: "Hi! Is the veg thali available now?", at: ago(6), clientId: "x1" },
    { id: "x2", chatId: "chat-rasoi", from: "acc-shop", kind: "text", text: "Yes! The veg thali is ready now — ₹180. Shall I add one?", by: { kind: "system", name: "" }, at: ago(6), clientId: "x2" },
    { id: "x3", chatId: "chat-rasoi", from: "acc-shop", kind: "text", text: "Pay 360 INR · 2 veg thalis", by: { kind: "system", name: "" }, ask: { amount: 360, currency: "INR", note: "2 veg thalis" }, at: ago(5), clientId: "x3" },
  ];
  if (customer === "person") custMsgs.push({ id: "x4", chatId: "chat-rasoi", from: "acc-shop", kind: "text", text: "Hi, Priya here — what's the new address?", by: { kind: "person", name: "Priya" }, at: ago(1), clientId: "x4" });
  const custChat = { id: "chat-rasoi", side: "self", person: shopPerson, lastAt: now, last: { from: "acc-shop", kind: "text", preview: "Pay 360 INR · 2 veg thalis" }, unread: 0 };
  await context.route(`${API_ORIGIN}/api/helloo/**`, async (route) => {
    const r = route.request(); const u = new URL(r.url()); const p = u.pathname; const method = r.method();
    let body = null; try { body = r.postDataJSON(); } catch (e) { /* none */ }
    const j = (o, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(Object.assign({ success: status < 300 }, o)) });
    if (p.startsWith("/api/helloo/business")) s.calls.push({ method, path: p, query: u.search, body });
    if (p === "/api/helloo/business/teams") return j({ shops: team });
    if (s.fail && p.startsWith(s.fail)) return j({ message: "Could not do that right now." }, 500);
    if (p === "/api/helloo/business" && method === "GET") return j({ business: u.searchParams.get("shop") ? Object.assign({}, s.business, { owner: false, key: undefined, deliveries: undefined, webhookUrl: undefined }) : s.business });
    if (p === "/api/helloo/business" && method === "PUT") {
      if ((body.mode === "first" || body.mode === "only") && !s.business.key) return j({ code: "no_key", message: "Make a key for your system first." }, 400);
      if (body.mode) s.business.mode = body.mode;
      if (body.webhookUrl !== undefined) s.business.webhookUrl = body.webhookUrl;
      for (const k of ["handover", "events"]) if (body[k]) Object.assign(s.business[k], body[k]);
      return j({ business: s.business });
    }
    if (p === "/api/helloo/business/key") { s.business.key = { id: "hb_live_7Hq2m9xKaB3c", madeAt: now }; return j({ key: { id: "hb_live_7Hq2m9xKaB3c", secret: "hb_live_7Hq2m9xKaB3c.sQ9v2Lk8Rr4WmZp0Tq7Yx1Cd5Fg3Hj6Nb", signingSecret: "whsec_Pm4Kq8Vt2Xc6Bn0Lr5Ws9Jd" } }); }
    if (p === "/api/helloo/business/test") { const d = { id: "e1", event: "ping", status: "ok", code: 200, ms: 182, tries: 1, at: now }; s.business.deliveries = [d, { id: "e0", event: "message.received", status: "ok", code: 200, ms: 140, tries: 2, at: ago(30) }]; s.business.lastDelivery = { at: now, ok: true }; return j({ test: { ok: true, code: 200, ms: 182 } }); }
    if (p === "/api/helloo/business/team" && method === "POST") { if (body.gloobalId !== "PRIYA") return j({ code: "no_such_id", message: "No one has that GLOOBAL ID." }, 404); s.business.team = [{ id: "acc-p", name: "Priya", payments: false }]; return j({ business: s.business }); }
    if (p === "/api/helloo/business/inbox") { const st = u.searchParams.get("state"); return j({ chats: s.chats.filter((c) => !st || c.handler === st) }); }
    if (p === "/api/helloo/business/chats/c1") return j({ chat: s.chats[0], mine: s.thread.mine, notes: s.thread.notes, messages: s.thread.messages });
    if (p === "/api/helloo/business/chats/c1/take") { s.thread.mine = true; Object.assign(s.chats[0], { handler: "person", person: "Asha" }); return j({ chat: s.chats[0], mine: true }); }
    if (p === "/api/helloo/business/chats/c1/give-back") { s.thread.mine = false; Object.assign(s.chats[0], { handler: "system", person: "" }); return j({ chat: s.chats[0], mine: false }); }
    if (p === "/api/helloo/business/chats/c1/reply") { s.thread.messages.push({ id: "m" + (s.thread.messages.length + 1), from: "shop", kind: "text", text: body.text, by: { kind: "person", name: "Asha" }, at: new Date().toISOString() }); return j({ message: {} }); }
    if (p === "/api/helloo/business/chats/c1/note") { s.thread.notes.push({ name: "Asha", text: body.text, at: now }); return j({ notes: s.thread.notes }); }
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }].concat(side === "shop" ? [{ as: "acc-a", kind: "shop", accountId: "acc-a", gloobalId: A.symbolId, name: "Rasoi Ghar", handle: "rasoi.ghar", fresh: 0, calls: { mode: "always" } }] : []) });
    if (p === "/api/helloo/chats" && method === "GET") return j({ chats: customer ? [custChat] : [] });
    if (p === "/api/helloo/chats/chat-rasoi/messages" && method === "GET") return j({ messages: custMsgs, more: false });
    if (p === "/api/helloo/chats/chat-rasoi/messages" && method === "POST") { s.calls.push({ method, path: p, body }); const m = { id: "s" + s.calls.length, chatId: "chat-rasoi", from: "acc-a", kind: "text", text: body.text, clientId: body.clientId, at: new Date().toISOString() }; custMsgs.push(m); return j({ message: m }, 201); }
    if (p === "/api/helloo/contacts") return j({ contacts: customer ? [shopPerson] : [] });
    if (p === "/api/helloo/calls") return j({ calls: [] });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    return j({ asks: [], prices: {}, blocked: [], invites: [], contacts: [], shops: [], messages: [], more: false });
  });
  await context.route("**/api/social/**", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ success: true, posts: [], stories: [], people: [], tags: [], items: [] }) }));
  await context.route(`${ORIGIN}/**`, (route) => {
    let f = path.join(DIST, decodeURIComponent(new URL(route.request().url()).pathname));
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) f = path.join(DIST, "index.html");
    const type = f.endsWith(".js") ? "text/javascript" : f.endsWith(".css") ? "text/css" : f.endsWith(".html") ? "text/html" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".png") ? "image/png" : "application/octet-stream";
    return route.fulfill({ status: 200, contentType: type, body: fs.readFileSync(f) });
  });
  const token = Buffer.from(JSON.stringify({ sub: A.symbolId, app: "helloo", iat: Date.now(), exp: Date.now() + 864e5 })).toString("base64url") + ".sig";
  await context.addInitScript(({ A, token, side, openMe }) => {
    if (location.origin !== "https://helloo.test") return;
    localStorage.setItem("gloobal.session.v1", JSON.stringify({ user: { symbolId: A.symbolId, fullName: A.fullName, mobileNumber: A.mobileNumber, country: A.country, countryIso: A.countryIso, currency: A.currency, accountId: "acc-a" }, phoneNumber: A.mobileNumber, token, savedAt: Date.now(), loggedInAt: new Date().toISOString(), biometricEnrolled: false }));
    localStorage.setItem("gloobal.permissionsGateSeen.v1", "1"); localStorage.setItem("gloobal.hasRegistered.v1", "1");
    localStorage.setItem("helloo.face", JSON.stringify({ account: "acc-a", as: side === "shop" ? "acc-a" : "self" }));
    if (openMe) sessionStorage.setItem("helloo.openMe", "1");
  }, { A, token, side, openMe: !customer });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(ORIGIN + "/");
  return { context, page, errors, s };
}
const back = (page) => page.getByRole("button", { name: "Back" }).last().click();

test("the owner sets up Business chat: who answers, a key shown once, the web address, a test, a team", async () => {
  const { context, page, errors, s } = await open();
  await page.getByText("Business chat").first().waitFor({ timeout: 25000 });
  await shot(page, "0-me");
  await page.getByText("Business chat").first().click();
  await page.getByTestId("biz-home").waitFor({ timeout: 10000 });
  assert.equal(await page.getByTestId("biz-mode-now").innerText(), "You and your team");
  assert.equal(await page.getByTestId("biz-connected").textContent(), "Not connected");
  await shot(page, "1-home");

  await page.getByText("Who answers").first().click();
  await page.getByTestId("biz-mode-first").click();
  await page.getByText("Make a key for your system first.").waitFor({ timeout: 5000 });
  assert.equal(await page.getByTestId("biz-mode-first").getAttribute("aria-pressed"), "false", "not switched without a key");
  await page.getByRole("button", { name: "Connect your system" }).click();

  await page.getByTestId("biz-connect").waitFor();
  await page.getByRole("button", { name: "Make your key" }).click();
  await page.getByTestId("biz-secret").waitFor();
  assert.match(await page.getByTestId("biz-secret").innerText(), /^hb_live_7Hq2m9xKaB3c\./);
  await shot(page, "2-key-once");
  await page.getByTestId("biz-webhook").fill("https://rasoighar.in/helloo/hook");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.getByRole("button", { name: "Send test" }).click();
  await page.getByText("✓ Your system answered 200 in 182 ms").waitFor();
  assert.ok(s.calls.some((c) => c.method === "PUT" && c.body.webhookUrl === "https://rasoighar.in/helloo/hook"));
  assert.equal(await page.getByTestId("biz-delivery").count(), 2);
  await page.evaluate(() => { const el = document.querySelector('[data-testid="biz-connect"] div[style*="overflow-y: auto"]'); el.scrollTop = el.scrollHeight; });
  await shot(page, "3-connect");
  await back(page);

  await page.getByText("Who answers").first().click();
  await page.getByTestId("biz-mode-first").click();
  await page.waitForFunction(() => document.querySelector('[data-testid="biz-mode-first"]').getAttribute("aria-pressed") === "true");
  await shot(page, "4-answer");
  await back(page);
  assert.equal(await page.getByTestId("biz-mode-now").innerText(), "Your system first, then your team");
  assert.equal(await page.getByTestId("biz-connected").textContent(), "Connected");

  await page.getByText("Team", { exact: true }).first().click();
  await page.getByTestId("biz-team-id").fill("NOBODY");
  await page.getByRole("button", { name: "Add to team" }).click();
  await page.getByText("No one has that GLOOBAL ID.").waitFor();
  await page.getByTestId("biz-team-id").fill("PRIYA");
  await page.getByRole("button", { name: "Add to team" }).click();
  await page.getByText("Priya", { exact: true }).waitFor();
  assert.equal(await page.getByTestId("biz-team-row").count(), 2);
  await shot(page, "5-team");
  await back(page);
  await shot(page, "1b-home-connected");

  // A new key replaces the one the shop's system uses: asked in Helloo's own sheet first.
  await page.getByText("Your system", { exact: true }).first().click();
  const keysBefore = s.calls.filter((c) => c.path === "/api/helloo/business/key").length;
  await page.getByRole("button", { name: "Make a new key" }).click();
  const ask = page.getByRole("dialog", { name: "Make a new key" });
  await ask.waitFor();
  assert.match(await ask.innerText(), /stops working at once/);
  await shot(page, "3b-new-key-ask");
  await ask.getByRole("button", { name: "Keep this one" }).click();
  await ask.waitFor({ state: "detached" });
  assert.equal(s.calls.filter((c) => c.path === "/api/helloo/business/key").length, keysBefore, "kept: no new key");
  assert.deepEqual(errors, []);
  await context.close();
});

test("the shop inbox: a chat waiting for a person is taken, answered, noted and given back", async () => {
  const { context, page, errors, s } = await open();
  s.business.mode = "first"; s.business.key = { id: "hb_live_x" }; s.business.webhookUrl = "https://rasoighar.in/h";
  await page.getByText("Business chat").first().waitFor({ timeout: 25000 });
  await page.getByText("Business chat").first().click();
  await page.getByText("Shop inbox").first().click();
  await page.getByTestId("biz-chat-row").first().waitFor();
  assert.equal(await page.getByTestId("biz-chat-row").count(), 1, "Waiting first");
  await shot(page, "6-inbox");
  await page.getByTestId("biz-chat-row").first().click();
  await page.getByTestId("biz-waiting").waitFor();
  assert.match(await page.getByTestId("biz-waiting").innerText(), /Asked to talk to someone/);
  assert.equal(await page.getByTestId("biz-reply-input").isDisabled(), true, "take over to reply");
  await shot(page, "7-waiting");
  await page.getByTestId("biz-take-over").click();
  await page.getByTestId("biz-mine").waitFor();
  await page.getByTestId("biz-reply-input").fill("Sure! Send me the new address 🙂");
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByText("Sure! Send me the new address 🙂").waitFor();
  await page.getByRole("button", { name: "Note to your team" }).click();
  await page.getByTestId("biz-reply-input").fill("Regular customer. Usually orders on Sundays.");
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByTestId("biz-note").waitFor();
  await shot(page, "8-taken");
  assert.ok(s.calls.some((c) => c.path.endsWith("/reply") && c.body.text === "Sure! Send me the new address 🙂"));
  assert.ok(s.calls.some((c) => c.path.endsWith("/note")));
  await page.getByTestId("biz-give-back").click();
  await page.getByTestId("biz-system").waitFor();
  assert.deepEqual(errors, []);
  await context.close();
});

test("a team member opens the shop's inbox from their own Me", async () => {
  const { context, page, errors, s } = await open({ side: "self", team: [{ id: "acc-shop", name: "Rasoi Ghar" }] });
  await page.getByText("Shop inbox").first().waitFor({ timeout: 25000 });
  await page.getByText("Shop inbox").first().click();
  await page.getByTestId("biz-inbox").waitFor();
  await page.getByTestId("biz-chat-row").first().waitFor();
  assert.ok(s.calls.every((c) => c.path === "/api/helloo/business/teams" || /shop=acc-shop/.test(c.query)), "every call names the shop");
  assert.equal(await page.getByText("Business chat").count(), 0, "no settings for the team");
  assert.deepEqual(errors, []);
  await context.close();
});

test("the customer sees the shop's assistant labelled, pays from the card, and can ask for a person", async () => {
  const { context, page, errors, s } = await open({ side: "self", customer: true });
  await page.getByTestId("helloo-find").click(); await page.getByTestId("helloo-find").fill("Rasoi");
  await page.getByText("Pay 360 INR · 2 veg thalis").first().click();
  await page.locator('[data-helloo-by="system"]').first().waitFor({ timeout: 15000 });
  // The shop's name as Helloo shows it (its handle), then "'s assistant".
  assert.match(await page.locator('[data-helloo-by="system"]').first().innerText(), /^rasoi\.ghar's assistant$/);
  assert.equal(await page.locator('[data-helloo-card="request"]').count(), 1);
  await shot(page, "9-customer");
  await page.getByTestId("helloo-ask-person").click();
  await page.waitForFunction(() => true);
  for (let i = 0; i < 20 && !s.calls.some((c) => c.body && c.body.text === "Talk to a person"); i++) await page.waitForTimeout(200);
  assert.ok(s.calls.some((c) => c.path === "/api/helloo/chats/chat-rasoi/messages" && c.body.text === "Talk to a person"));
  await page.getByTestId("helloo-pay-ask").click();
  const sheet = page.getByRole("dialog").last();
  await sheet.waitFor();
  assert.match(await sheet.innerText(), /360/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("a person's reply carries their first name and the shop's", async () => {
  const { context, page, errors } = await open({ side: "self", customer: "person" });
  await page.getByTestId("helloo-find").click(); await page.getByTestId("helloo-find").fill("Rasoi");
  await page.getByText("Pay 360 INR · 2 veg thalis").first().click();
  await page.locator('[data-helloo-by="person"]').first().waitFor({ timeout: 15000 });
  assert.match(await page.locator('[data-helloo-by="person"]').first().innerText(), /^Priya · rasoi\.ghar$/i);
  assert.equal(await page.getByTestId("helloo-ask-person").count(), 0, "a person is answering: no need to ask");
  await shot(page, "10-customer-person");
  assert.deepEqual(errors, []);
  await context.close();
});

test("a screen that doesn't load says so, and tries again", async () => {
  const { context, page, errors, s } = await open({ fail: "/api/helloo/business" });
  await page.getByText("Business chat").first().waitFor({ timeout: 25000 });
  await page.getByText("Business chat").first().click();
  await page.getByText("Business chat didn't load: Could not do that right now.").waitFor();
  s.fail = "";
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByTestId("biz-home").waitFor();
  await context.close();
  const two = await open({ fail: "/api/helloo/business/inbox" });
  await two.page.getByText("Business chat").first().waitFor({ timeout: 25000 });
  await two.page.getByText("Business chat").first().click();
  await two.page.getByText("Shop inbox").first().click();
  await two.page.getByText(/The inbox didn't load/).first().waitFor();
  assert.equal(await two.page.getByText("Nobody is waiting for a person.").count(), 0, "an error is not an empty inbox");
  two.s.fail = "";
  await two.page.getByRole("button", { name: "Try again" }).click();
  await two.page.getByTestId("biz-chat-row").first().waitFor();
  assert.deepEqual(errors.concat(two.errors), []);
  await two.context.close();
});
