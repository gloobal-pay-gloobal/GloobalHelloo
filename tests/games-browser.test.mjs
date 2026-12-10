// Games in a chat (11 Dec 2026), in a real browser with real touch: Helloo as
// built, against a fake server that uses the REAL game rules
// (GLOOBAL server/lib/hellooGames.js), so every move is checked the way the
// live server checks it.
//
//   node --test tests/games-browser.test.mjs   (needs the GLOOBAL checkout beside this one)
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
const req = createRequire(path.join(GLOOBAL, "package.json"));
const { chromium } = req("playwright");
const Rules = req(path.join(GLOOBAL, "server", "lib", "hellooGames.js"));
const A = ACCOUNTS.india;
const same = (a, b) => String(a) === String(b);
// SHOTS=<folder> also saves screenshots of the flow.
const SHOTS = process.env.SHOTS || "";
const shot = async (page, name) => { if (SHOTS) { await page.waitForTimeout(400); await page.screenshot({ path: path.join(SHOTS, `${name}.png`) }); } };

let browser;
before(() => {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, env: { ...process.env, GLOOBAL_ROOT: GLOOBAL }, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
});
after(async () => { if (browser) await browser.close(); });

async function open({ messages = [] } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 360, height: 780 }, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  const sockets = [];
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { sockets.push(ws); ws.onMessage((raw) => { try { if (JSON.parse(String(raw)).type === "auth") ws.send(JSON.stringify({ type: "ready" })); } catch (e) { /* fine */ } }); });
  const now = new Date().toISOString();
  const ravi = { accountId: "acc-c", gloobalId: "GL-RAVI-1", name: "Ravi Kumar", countryIso: "IN", side: "self", badge: 1 };
  const chats = [{ id: "chat-ravi", side: "self", person: ravi, lastAt: now, last: { from: "acc-c", kind: "text", preview: "Stuck in traffic" }, unread: 0 }];
  const msgs = [{ id: "t0", chatId: "chat-ravi", from: "acc-c", kind: "text", text: "Stuck in traffic, 20 mins", at: now }, ...messages];
  const sent = [], moves = [];
  let n = 0;
  const server = { msgs, sent, moves, sockets, forceStale: false };
  await context.route(`${API_ORIGIN}/api/helloo/**`, (route) => {
    const r = route.request(); const p = new URL(r.url()).pathname; const method = r.method();
    let body = null; try { body = r.postDataJSON(); } catch (e) { /* none */ }
    const j = (o, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(Object.assign({ success: status < 300 }, o)) });
    if (p === "/api/helloo/faces") return j({ faces: [{ as: "self", kind: "self", accountId: "acc-a", gloobalId: A.symbolId, name: A.fullName, fresh: 0 }] });
    if (p === "/api/helloo/chats" && method === "GET") return j({ chats });
    if (p === "/api/helloo/chats" && method === "POST") return j({ chat: chats[0] });
    if (p === "/api/helloo/contacts") return j({ contacts: [ravi] });
    if (p === "/api/helloo/chats/chat-ravi/messages" && method === "GET") return j({ messages: msgs, more: false });
    if (p === "/api/helloo/chats/chat-ravi/messages" && method === "POST") {
      sent.push(body);
      let game = null;
      if (body.kind === "game") {
        try { game = Rules.gameOut(Rules.gameFromBody(body, { fromId: "acc-a", toId: "acc-c", inGroup: false })); } catch (e) { return j({ code: e.code, message: e.message }, e.status); }
      }
      const m = Object.assign({ id: `m${++n}`, chatId: "chat-ravi", from: "acc-a", at: new Date().toISOString(), clientId: body.clientId, kind: body.kind }, body.kind === "text" ? { text: body.text } : {}, game ? { game } : {});
      msgs.push(m);
      return j({ message: m }, 201);
    }
    const mv = p.match(/^\/api\/helloo\/messages\/([^/]+)\/game$/);
    if (mv) {
      const m = msgs.find((x) => x.id === mv[1]);
      moves.push(body);
      if (server.forceStale) { server.forceStale = false; return j({ code: "game_moved", message: "The board changed just now. Look again.", game: m.game }, 409); }
      try {
        m.game = Rules.gameOut(Rules.tttMove(Object.assign({}, m.game), "acc-a", body.cell, body.version, same));
        return j({ message: m });
      } catch (e) { return j({ code: e.code, message: e.message, game: m.game }, e.status); }
    }
    if (p === "/api/helloo/calls") return j({ calls: [] });
    if (p === "/api/helloo/calls/active") return j({ call: null });
    if (p === "/api/helloo/badge") return j({ count: 0 });
    if (p === "/api/helloo/photos") return j({ photos: {} });
    if (/presence$/.test(p)) return j({ online: true, lastSeen: now });
    return j({ asks: [], prices: {}, blocked: [], invites: [], shops: [] });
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
  const swipe = async (x0, y0, x1, y1, steps = 10, ms = 160) => {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: x0, y: y0 }] });
    for (let i = 1; i <= steps; i++) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x0 + (x1 - x0) * i / steps, y: y0 + (y1 - y0) * i / steps }] }); await page.waitForTimeout(ms / steps); }
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  await page.goto(ORIGIN + "/");
  await page.getByTestId("helloo-find").waitFor({ timeout: 20000 });
  await page.getByTestId("helloo-find").click();
  await page.getByTestId("helloo-find").fill("Ravi");
  await page.getByText("Ravi Kumar").first().click();
  await page.getByTestId("helloo-game-handle").waitFor({ timeout: 10000 });
  const pushUpdate = async (message) => { for (const ws of sockets) ws.send(JSON.stringify({ type: "update", message })); await page.waitForTimeout(500); };
  return { context, page, errors, swipe, server, pushUpdate };
}

test("the game button sits on the left edge, drags up and down, stays left, and is remembered", async () => {
  const { context, page, swipe, errors } = await open();
  const handle = page.getByTestId("helloo-game-handle");
  const a = await handle.boundingBox();
  await shot(page, "1-chat-with-game-button");
  assert.ok(a.x <= 0.5, `not on the left edge (x=${a.x})`);
  await swipe(a.x + a.width / 2, a.y + a.height / 2, a.x + a.width / 2 + 120, a.y + a.height / 2 - 200, 12, 300);
  await page.waitForTimeout(300);
  const b = await handle.boundingBox();
  assert.ok(b.y < a.y - 150, `did not move up (${a.y} -> ${b.y})`);
  assert.ok(b.x <= 0.5, "a sideways drag pulled it off the left edge");
  assert.equal(await page.getByTestId("games-sheet").count(), 0, "a drag opened the games");
  // Never into the header or onto the typing bar.
  await swipe(b.x + 15, b.y + b.height / 2, b.x + 15, -100, 12, 300);
  const top = await handle.boundingBox();
  assert.ok(top.y >= 60, `dragged into the header (y=${top.y})`);
  await swipe(top.x + 15, top.y + top.height / 2, top.x + 15, 900, 12, 300);
  const bottom = await handle.boundingBox();
  const bar = await page.locator("textarea, input[placeholder='Message']").first().boundingBox().catch(() => null);
  assert.ok(bottom.y + bottom.height <= 780 - 100, `dragged onto the typing bar (bottom=${bottom.y + bottom.height})`);
  if (bar) assert.ok(bottom.y + bottom.height <= bar.y, "it covers the message box");
  const saved = await page.evaluate(() => localStorage.getItem("helloo.gameHandle.y"));
  assert.ok(saved && Number(saved) > 0 && Number(saved) < 1, `position not saved (${saved})`);
  await page.reload();
  await page.getByTestId("helloo-find").waitFor({ timeout: 20000 });
  await page.getByTestId("helloo-find").click(); await page.getByTestId("helloo-find").fill("Ravi"); await page.getByText("Ravi Kumar").first().click();
  const again = await page.getByTestId("helloo-game-handle").boundingBox();
  assert.ok(Math.abs(again.y - bottom.y) < 3, `not remembered (${bottom.y} -> ${again.y})`);
  // A plain tap opens the games.
  await page.getByTestId("helloo-game-handle").tap();
  // Wherever it sits, the tap opens the games and nothing under the finger.
  await page.waitForTimeout(600);
  assert.equal(await page.getByTestId("phal-kaat").count(), 0, "the tap went through to a game");
  await page.getByTestId("games-sheet").waitFor();
  await shot(page, "2-play-sheet");
  const sheet = await page.getByTestId("games-sheet").innerText();
  assert.match(sheet, /Play with Ravi/i);
  assert.match(sheet, /no money, no bets, no prizes/);
  for (const soon of ["game-chess", "game-ludo", "game-sudoku"]) assert.equal(await page.getByTestId(soon).isDisabled(), true, `${soon} should say Soon`);
  assert.equal(await page.getByTestId("game-ttt").isDisabled(), false);
  assert.deepEqual(errors, []);
  await context.close();
});

test("tic-tac-toe: invite, moves checked by the server, the other side's move arrives live, and a win", async () => {
  const { context, page, server, pushUpdate, errors } = await open();
  await page.getByTestId("helloo-game-handle").tap();
  await page.getByTestId("game-ttt").click();
  const card = page.getByTestId("game-card-ttt").last();
  await card.waitFor();
  assert.deepEqual(server.sent.at(-1).game, { type: "ttt" });
  await page.waitForFunction(() => { const c = [...document.querySelectorAll("[data-testid=game-card-ttt]")].pop(); return c && c.dataset.state === "your-turn"; });
  assert.match(await card.innerText(), /Your turn/);
  await shot(page, "3-ttt-card");
  await page.getByTestId("game-card-play").last().click();
  const sheet = page.getByTestId("ttt-sheet");
  await sheet.waitFor();
  await page.getByTestId("ttt-cell-4").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=ttt-sheet]")?.dataset.state === "their-turn");
  assert.deepEqual(server.moves.at(-1), { cell: 4, version: 0 });
  assert.match(await page.getByTestId("ttt-say").innerText(), /Waiting for Ravi/);
  await shot(page, "4-ttt-waiting");
  assert.equal(await page.getByTestId("ttt-cell-0").isDisabled(), true, "the board takes taps on their turn");
  // Ravi moves on his phone: the server sends the new board.
  const gm = server.msgs.find((m) => m.kind === "game");
  gm.game = Rules.gameOut(Rules.tttMove(gm.game, "acc-c", 0, gm.game.version, same));
  await pushUpdate(gm);
  await page.waitForFunction(() => document.querySelector("[data-testid=ttt-sheet]")?.dataset.state === "your-turn");
  // X: 4, 1, 7 — down the middle. Ravi plays 2 between.
  await page.getByTestId("ttt-cell-1").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=ttt-sheet]")?.dataset.state === "their-turn");
  gm.game = Rules.gameOut(Rules.tttMove(gm.game, "acc-c", 2, gm.game.version, same));
  await pushUpdate(gm);
  await page.waitForFunction(() => document.querySelector("[data-testid=ttt-sheet]")?.dataset.state === "your-turn");
  await page.getByTestId("ttt-cell-7").click();
  await page.waitForFunction(() => document.querySelector("[data-testid=ttt-sheet]")?.dataset.state === "won");
  assert.match(await page.getByTestId("ttt-say").innerText(), /You won/);
  await shot(page, "5-ttt-won");
  for (let i = 0; i < 9; i++) assert.equal(await page.getByTestId(`ttt-cell-${i}`).isDisabled(), true, "the board takes taps after the game");
  // Back in the chat: the card says so, and offers another game.
  await page.getByText("Back to chat").click();
  await page.waitForFunction(() => [...document.querySelectorAll("[data-testid=game-card-ttt]")].pop()?.dataset.state === "won");
  const before = server.sent.length;
  await page.getByTestId("game-card-again").last().click();
  await page.waitForFunction((n) => document.querySelectorAll("[data-testid=game-card-ttt]").length === n, 2);
  assert.equal(server.sent.length, before + 1);
  assert.deepEqual(errors, []);
  await context.close();
});

test("tic-tac-toe: a tap on a board that just changed shows the board as it is now", async () => {
  const start = Rules.gameOut(Rules.newTtt("acc-a", "acc-c"));
  const { context, page, server } = await open({ messages: [{ id: "g9", chatId: "chat-ravi", from: "acc-a", kind: "game", game: start, at: new Date().toISOString() }] });
  await page.getByTestId("game-card-play").last().click();
  await page.getByTestId("ttt-sheet").waitFor();
  server.forceStale = true;
  // Meanwhile the board moved on (X at 0, O at 8): the server refuses the
  // tap and sends the board as it is now.
  server.msgs.find((m) => m.id === "g9").game = Rules.gameOut(Rules.tttMove(Rules.tttMove(Rules.newTtt("acc-a", "acc-c"), "acc-a", 0, 0, same), "acc-c", 8, 1, same));
  await page.getByTestId("ttt-cell-4").click();
  await page.getByTestId("ttt-error").waitFor();
  assert.match(await page.getByTestId("ttt-error").innerText(), /board changed/);
  assert.match(await page.getByTestId("ttt-cell-0").getAttribute("aria-label"), /X/);
  assert.match(await page.getByTestId("ttt-cell-8").getAttribute("aria-label"), /O/);
  await context.close();
});

test("Phal Kaat: swipe to cut, the score counts, end the round, send it, play again", async () => {
  const { context, page, swipe, server, errors } = await open();
  await page.getByTestId("helloo-game-handle").tap();
  await page.getByTestId("game-fruit").click();
  await page.getByTestId("phal-kaat").waitFor();
  assert.equal(await page.getByTestId("phal-score").innerText(), "0");
  assert.match(await page.getByTestId("phal-time").innerText(), /^0:(60|59)$/);
  let score = 0;
  for (let i = 0; i < 60 && score < 3; i++) {
    const y = 260 + (i % 5) * 70;
    await swipe(20, y, 340, y - 40, 14, 160);
    score = Number(await page.getByTestId("phal-score").innerText());
  }
  assert.ok(score >= 3, `could not cut fruit (score ${score})`);
  if (SHOTS) { await swipe(20, 330, 340, 300, 14, 400); await page.screenshot({ path: path.join(SHOTS, "6-phal-kaat.png") }); }
  assert.match(await page.getByTestId("phal-time").innerText(), /^0:[0-5]\d$/, "the clock runs");
  await page.getByTestId("phal-end").click();
  await page.getByTestId("phal-result").waitFor();
  await shot(page, "7-phal-result");
  const final = Number(await page.getByTestId("phal-final").innerText());
  assert.ok(final >= score, "the final score is less than the score shown");
  const best = await page.evaluate(() => Number(localStorage.getItem("helloo.phalKaat.best")));
  assert.equal(best, final);
  await page.getByTestId("phal-send").click();
  await page.waitForFunction(() => /Sent/.test(document.querySelector("[data-testid=phal-send]")?.innerText || ""));
  assert.deepEqual(server.sent.at(-1).game, { type: "fruit", score: final });
  await page.getByTestId("phal-again").click();
  await page.waitForFunction(() => !document.querySelector("[data-testid=phal-result]"));
  assert.equal(await page.getByTestId("phal-score").innerText(), "0");
  await page.getByTestId("phal-end").click();
  await page.getByTestId("phal-close").click();
  await page.getByTestId("game-card-fruit").last().waitFor();
  await shot(page, "8-score-card");
  assert.match(await page.getByTestId("game-card-fruit").last().innerText(), new RegExp(`${final} pts[\\s\\S]*Your score`));
  assert.deepEqual(errors, []);
  await context.close();
});

test("a friend's score card opens Phal Kaat to beat it", async () => {
  const { context, page } = await open({ messages: [{ id: "f1", chatId: "chat-ravi", from: "acc-c", kind: "game", game: { type: "fruit", score: 42 }, at: new Date().toISOString() }] });
  const card = page.getByTestId("game-card-fruit").last();
  assert.match(await card.innerText(), /42 pts[\s\S]*Beat my score\?/);
  await page.getByTestId("game-card-fruit-play").last().click();
  await page.getByTestId("phal-kaat").waitFor();
  await context.close();
});

test("tic-tac-toe is offered for two only; in a group it says so", async () => {
  const src = fs.readFileSync(path.join(ROOT, "frontend", "screens", "Games.jsx"), "utf8");
  assert.match(src, /tile\("ttt", "Tic-tac-toe", group \? "For two" : "1 min", "game-ttt", group \? null : onTtt\)/);
  const app = fs.readFileSync(path.join(ROOT, "frontend", "HellooApp.jsx"), "utf8");
  assert.match(app, /<HellooGamesSheet person=\{person\} group=\{Boolean\(serverChat && serverChat\.group\)\}/);
});
