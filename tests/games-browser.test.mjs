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
const Word = req(path.join(GLOOBAL, "server", "lib", "hellooWord.js"));
const Daily = req(path.join(GLOOBAL, "server", "lib", "hellooDaily.js"));
// The daily-games store over a pretend table that answers like Mongo.
function dailyTable() {
  const rows = [];
  let k = 0;
  const match = (row, q) => Object.entries(q).every(([key, v]) => (key === "_id" ? row._id === v : String(row[key]) === String(v)));
  return {
    findOne: (q) => ({ lean: async () => { const row = rows.find((x) => match(x, q)); return row ? structuredClone(row) : null; } }),
    findOneAndUpdate: (q, u, o) => ({ lean: async () => {
      let row = rows.find((x) => match(x, q));
      if (!row) { if (!o.upsert) return null; row = Object.assign({ _id: `d${++k}` }, q, u.$setOnInsert); rows.push(row); return structuredClone(row); }
      if (u.$set) Object.assign(row, structuredClone(u.$set));
      if (u.$inc) for (const [key, v] of Object.entries(u.$inc)) row[key] += v;
      return structuredClone(row);
    } }),
  };
}
// The Word of the day store over a pretend table that answers like Mongo
// for the calls lib/hellooWord.js makes.
function wordTable() {
  const rows = [];
  const match = (r, q) => same(r.userId, q.userId) && r.day === q.day && (q.done === undefined || r.done !== true) && (q.guesses === undefined || r.guesses.length === q.guesses.$size);
  return {
    findOne: (q) => ({ lean: async () => rows.find((r) => match(r, q)) || null }),
    findOneAndUpdate: (q, u, o) => ({ lean: async () => {
      let r = rows.find((x) => match(x, q));
      if (!r) { if (!o.upsert) return null; r = { userId: q.userId, day: q.day, guesses: [], rows: [] }; rows.push(r); }
      r.guesses.push(u.$push.guesses); r.rows.push(u.$push.rows); Object.assign(r, u.$set);
      return { ...r, guesses: r.guesses.slice(), rows: r.rows.slice() };
    } }),
  };
}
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

async function open({ messages = [], viewport = { width: 360, height: 780 }, inset = 0 } = {}) {
  browser = browser || await chromium.launch();
  const context = await browser.newContext({ hasTouch: true, isMobile: true, viewport, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: "block", locale: "en-GB" });
  await installApi(context);
  const sockets = [];
  if (context.routeWebSocket) await context.routeWebSocket(/\/api\/helloo\/live/, (ws) => { sockets.push(ws); ws.onMessage((raw) => { try { if (JSON.parse(String(raw)).type === "auth") ws.send(JSON.stringify({ type: "ready" })); } catch (e) { /* fine */ } }); });
  const now = new Date().toISOString();
  const ravi = { accountId: "acc-c", gloobalId: "GL-RAVI-1", name: "Ravi Kumar", countryIso: "IN", side: "self", badge: 1 };
  const chats = [{ id: "chat-ravi", side: "self", person: ravi, lastAt: now, last: { from: "acc-c", kind: "text", preview: "Stuck in traffic" }, unread: 0 }];
  // A game a test sets up comes as _raw (the server's own copy, secrets and
  // all); the chat only ever gets gameOut of it, as from the real server.
  const raw = {};
  for (const m of messages) if (m._raw) { raw[m.id] = m._raw; m.game = Rules.gameOut(m._raw); delete m._raw; }
  const msgs = [{ id: "t0", chatId: "chat-ravi", from: "acc-c", kind: "text", text: "Stuck in traffic, 20 mins", at: now }, ...messages];
  const sent = [], moves = [];
  let n = 0;
  // dice: what Ludo's server rolls next (taken from the front).
  const server = { msgs, sent, moves, sockets, raw, forceStale: false, dice: [], word: Word.createHellooWord({ HellooWordDay: wordTable() }), daily: Daily.createHellooDaily({ HellooDailyPlay: dailyTable() }) };
  const rng = () => (server.dice.length ? server.dice.shift() : 3);
  await context.route(`${API_ORIGIN}/api/helloo/**`, async (route) => {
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
        const t = body.game && body.game.type;
        const word = t === "word" ? await server.word.resultFor("acc-a", body.game.day) : null;
        const daily = t === "sudoku" || t === "emoji" ? await server.daily.resultFor("acc-a", t, body.game.day, body.game.level) : null;
        try { game = Rules.gameFromBody(body, { fromId: "acc-a", toId: "acc-c", inGroup: false, word, daily }); } catch (e) { return j({ code: e.code, message: e.message }, e.status); }
      }
      const m = Object.assign({ id: `m${++n}`, chatId: "chat-ravi", from: "acc-a", at: new Date().toISOString(), clientId: body.clientId, kind: body.kind }, body.kind === "text" ? { text: body.text } : {}, game ? { game } : {});
      if (game) { raw[m.id] = game; m.game = Rules.gameOut(game); }
      msgs.push(m);
      return j({ message: m }, 201);
    }
    const mv = p.match(/^\/api\/helloo\/messages\/([^/]+)\/game$/);
    if (mv) {
      const m = msgs.find((x) => x.id === mv[1]);
      moves.push(body);
      if (server.forceStale) { server.forceStale = false; return j({ code: "game_moved", message: "The board changed just now. Look again.", game: m.game }, 409); }
      try {
        // Older tests move the other side by editing the chat's copy: use
        // whichever is newer.
        const base = raw[m.id] && Number(raw[m.id].version) >= Number(m.game.version) ? raw[m.id] : m.game;
        const next = Rules.gameAct(Object.assign({}, base), "acc-a", body, same, { members: ["acc-a", "acc-c"], rng });
        raw[m.id] = next; m.game = Rules.gameOut(next);
        return j({ message: m, mine: Rules.gameMine(next, "acc-a", same) });
      } catch (e) { return j({ code: e.code, message: e.message, game: m.game }, e.status); }
    }
    const mineRoute = p.match(/^\/api\/helloo\/messages\/([^/]+)\/game\/mine$/);
    if (mineRoute) return j({ mine: Rules.gameMine(raw[mineRoute[1]], "acc-a", same) });
    if (p.startsWith("/api/helloo/sudoku") || p.startsWith("/api/helloo/emoji")) {
      const q = new URL(r.url()).searchParams;
      try {
        if (p === "/api/helloo/sudoku") return j({ sudoku: await server.daily.sudoku("acc-a", q.get("tz"), q.get("level")) });
        if (p === "/api/helloo/sudoku/move") return j({ sudoku: await server.daily.sudokuMove("acc-a", body.tz, body.level, body) });
        if (p === "/api/helloo/emoji") return j({ emoji: await server.daily.emoji("acc-a", q.get("tz")) });
        if (p === "/api/helloo/emoji/answer") return j({ emoji: await server.daily.emojiAnswer("acc-a", body.tz, body.index, body.option) });
      } catch (e) { return j({ code: e.code, message: e.message }, e.status || 500); }
    }
    if (p === "/api/helloo/word" || p === "/api/helloo/word/guess") {
      try {
        const word = p === "/api/helloo/word" ? await server.word.today("acc-a", new URL(r.url()).searchParams.get("tz")) : await server.word.guess("acc-a", body.tz, body.guess);
        return j({ word });
      } catch (e) { return j({ code: e.code, message: e.message }, e.status || 500); }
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
  if (inset) await cdp.send("Emulation.setSafeAreaInsetsOverride", { insets: { bottom: inset } });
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
  // The other player moves (by default Ravi, acc-c), checked by the real
  // rules, and the chat gets the update live.
  const other = async (m, body, by = "acc-c", opts = {}) => {
    const g = server.raw[m.id];
    const next = Rules.gameAct(g, by, Object.assign({ version: g.version }, body), same, Object.assign({ members: ["acc-a", "acc-c"], rng }, opts));
    server.raw[m.id] = next; m.game = Rules.gameOut(next);
    await pushUpdate(m);
    return next;
  };
  return { context, page, errors, swipe, server, pushUpdate, other, cdp };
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
  for (const ready of ["ttt", "c4", "chess", "battle", "ludo", "draw", "bingo", "dots", "snakes", "fruit", "word", "sudoku", "emoji"]) assert.equal(await page.getByTestId(`game-${ready}`).isDisabled(), false, `${ready} should be playable`);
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

test("tic-tac-toe, Connect Four, Chess and Battleship are offered for two only; in a group they say so", async () => {
  const src = fs.readFileSync(path.join(ROOT, "frontend", "screens", "Games.jsx"), "utf8");
  for (const [k, n] of [["ttt", "Tic-tac-toe"], ["c4", "Connect Four"], ["chess", "Chess"], ["battle", "Battleship"]]) assert.ok(src.includes(`tile("${k}", "${n}", { two: true })`), k);
  assert.match(src, /const off = opts\.soon \|\| \(opts\.two && group\);/);
  assert.match(src, /opts\.soon \? "Soon" : "For two"/);
  for (const k of ["ttt", "c4", "chess", "battle"]) assert.throws(() => Rules.gameFromBody({ game: { type: k } }, { fromId: "acc-a", toId: null, inGroup: true }), (e) => e.code === "game_for_two");
  const app = fs.readFileSync(path.join(ROOT, "frontend", "HellooApp.jsx"), "utf8");
  assert.match(app, /<HellooGamesSheet person=\{person\} group=\{Boolean\(serverChat && serverChat\.group\)\}/);
});

// ── Connect Four, Ludo, Word of the day ──────────────────────────────────
const stateOf = (page, testid) => page.evaluate((t) => [...document.querySelectorAll(`[data-testid=${t}]`)].pop()?.dataset.state || "", testid);
const waitState = (page, testid, state) => page.waitForFunction(([t, s]) => [...document.querySelectorAll(`[data-testid=${t}]`)].pop()?.dataset.state === s, [testid, state]);

test("Connect Four: invite, drop discs, the other side's move arrives live, four down wins", async () => {
  const { context, page, server, pushUpdate, errors } = await open();
  await page.getByTestId("helloo-game-handle").tap();
  await page.getByTestId("game-c4").click();
  await page.getByTestId("game-card-c4").last().waitFor();
  assert.deepEqual(server.sent.at(-1).game, { type: "c4" });
  await waitState(page, "game-card-c4", "your-turn");
  await shot(page, "9-c4-card");
  await page.getByTestId("game-card-play").last().click();
  await page.getByTestId("c4-sheet").waitFor();
  const gm = server.msgs.find((m) => m.kind === "game" && m.game.type === "c4");
  for (let i = 0; i < 3; i++) {
    await page.getByTestId("c4-col-3").click();
    await waitState(page, "c4-sheet", "their-turn");
    assert.deepEqual(server.moves.at(-1), { col: 3, version: i * 2 });
    assert.equal(await page.getByTestId("c4-col-0").isDisabled(), true, "the board takes taps on their turn");
    gm.game = Rules.gameOut(Rules.c4Move(gm.game, "acc-c", 0, gm.game.version, same));
    await pushUpdate(gm);
    await waitState(page, "c4-sheet", "your-turn");
  }
  await shot(page, "10-c4-playing");
  await page.getByTestId("c4-col-3").click();
  await waitState(page, "c4-sheet", "won");
  assert.match(await page.getByTestId("c4-sheet-say").innerText(), /you won/i);
  await shot(page, "11-c4-won");
  for (let c = 0; c < 7; c++) assert.equal(await page.getByTestId(`c4-col-${c}`).isDisabled(), true);
  await page.getByText("Back to chat").click();
  await waitState(page, "game-card-c4", "won");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Ludo: begin it, a friend joins, start, the server rolls, move a token, the turn passes", async () => {
  const { context, page, server, pushUpdate, errors } = await open();
  await page.getByTestId("helloo-game-handle").tap();
  await page.getByTestId("game-ludo").click();
  await page.getByTestId("game-card-ludo").last().waitFor();
  assert.deepEqual(server.sent.at(-1).game, { type: "ludo" });
  await waitState(page, "game-card-ludo", "waiting");
  assert.match(await page.getByTestId("game-card-ludo").last().innerText(), /Waiting for players/);
  await shot(page, "12-ludo-waiting");
  const gm = server.msgs.find((m) => m.kind === "game" && m.game.type === "ludo");
  gm.game = Rules.gameOut(Rules.ludoAct(gm.game, "acc-c", { action: "join" }, gm.game.version, same, { members: ["acc-a", "acc-c"] }));
  await pushUpdate(gm);
  await waitState(page, "game-card-ludo", "can-start");
  await page.getByTestId("game-card-start").last().click();
  await waitState(page, "game-card-ludo", "roll");
  assert.deepEqual(server.moves.at(-1), { action: "start", version: 1 });
  await page.getByTestId("game-card-play").last().click();
  await page.getByTestId("ludo-sheet").waitFor();
  server.dice.push(6);
  await page.getByTestId("ludo-roll").click();
  await waitState(page, "ludo-sheet", "move");
  assert.match(await page.getByTestId("ludo-sheet-say").innerText(), /rolled 6/);
  await shot(page, "13-ludo-rolled");
  for (const t of [0, 1, 2, 3]) await page.getByTestId(`ludo-token-${t}`).waitFor();
  await page.getByTestId("ludo-token-0").click();
  await waitState(page, "ludo-sheet", "roll");
  assert.deepEqual(server.moves.at(-1), { action: "move", token: 0, version: 3 });
  assert.equal(gm.game.tokens[0], 0, "the token came out onto its start");
  server.dice.push(4);
  await page.getByTestId("ludo-roll").click();
  await waitState(page, "ludo-sheet", "move");
  assert.equal(await page.getByTestId("ludo-token-1").count(), 0, "a token at home base needs a six");
  await page.getByTestId("ludo-token-0").click();
  await waitState(page, "ludo-sheet", "their-turn");
  assert.equal(gm.game.tokens[0], 4);
  assert.match(await page.getByTestId("ludo-sheet-say").innerText(), /Green's turn/);
  await shot(page, "14-ludo-their-turn");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Word of the day: type on the keyboard, the server colours each try, win, send the colours to the chat", async () => {
  const { context, page, server, errors } = await open();
  await page.getByTestId("helloo-game-handle").tap();
  await page.getByTestId("game-word").click();
  await waitState(page, "word-screen", "playing");
  const tz = await page.evaluate(() => -new Date().getTimezoneOffset());
  const answer = Word.answerFor(Word.dayFor(tz));
  const miss = Word._answers.find((w) => w !== answer && w[0] !== answer[0]);
  const type = async (w) => { for (const ch of w) await page.getByTestId(`word-key-${ch}`).click(); await page.getByTestId("word-key-enter").click(); };
  // Too short, then not a word: both refused, nothing counted.
  for (const ch of "abc") await page.getByTestId(`word-key-${ch}`).click();
  await page.getByTestId("word-key-enter").click();
  assert.match(await page.getByTestId("word-say").innerText(), /Five letters/);
  for (let i = 0; i < 3; i++) await page.getByTestId("word-key-back").click();
  await type("qzxvj");
  await page.waitForFunction(() => /not.*word|word list/i.test(document.querySelector("[data-testid=word-say]")?.innerText || ""));
  for (let i = 0; i < 5; i++) await page.getByTestId("word-key-back").click();
  await type(miss);
  await page.waitForFunction(() => document.querySelector("[data-testid=word-row-0] span")?.style.borderStyle === "none");
  const colours = await page.$$eval("[data-testid=word-row-0] span", (els) => els.map((e) => getComputedStyle(e).backgroundColor));
  const want = Word.scoreGuess(miss, answer).split("").map((c) => ({ g: "rgb(22, 163, 74)", y: "rgb(202, 138, 4)", x: "rgb(148, 163, 184)" })[c]);
  assert.deepEqual(colours, want);
  await shot(page, "15-word-one-try");
  await type(answer);
  await waitState(page, "word-screen", "won");
  assert.match(await page.getByTestId("word-say").innerText(), /Got it in 2/);
  await shot(page, "16-word-won");
  await page.getByTestId("word-share").click();
  await page.waitForFunction(() => /Sent/.test(document.querySelector("[data-testid=word-share]")?.innerText || ""));
  const sentGame = server.sent.at(-1).game;
  assert.equal(sentGame.type, "word");
  assert.ok(!JSON.stringify(server.sent.at(-1)).includes(answer), "the letters went to the chat");
  await page.getByTestId("word-close").click();
  await page.getByTestId("game-card-word").last().waitFor();
  assert.match(await page.getByTestId("game-card-word").last().innerText(), /Got it in 2/);
  await shot(page, "17-word-card");
  // Back in today: the game is over, the keyboard is gone.
  await page.getByTestId("game-card-word-play").last().click();
  await waitState(page, "word-screen", "won");
  assert.equal(await page.getByTestId("word-keyboard").count(), 0);
  assert.deepEqual(errors, []);
  await context.close();
});

// Games mid-play, for the size checks: you (acc-a) to move in each.
function partyGames() {
  const m2 = { members: ["acc-a", "acc-c"] };
  const go = (g, by, body, opts = {}) => Rules.gameAct(g, by, Object.assign({ version: g.version }, body), same, Object.assign({}, m2, opts));
  let chess = Rules.gameFromBody({ game: { type: "chess" } }, { fromId: "acc-a", toId: "acc-c" });
  chess = go(chess, "acc-a", { from: "e2", to: "e4" }); chess = go(chess, "acc-c", { from: "e7", to: "e5" });
  let battle = Rules.gameFromBody({ game: { type: "battle" } }, { fromId: "acc-a", toId: "acc-c" });
  battle = go(battle, "acc-a", { action: "place", shuffle: true }); battle = go(battle, "acc-c", { action: "place", ships: [[0, 1, 2, 3], [16, 24, 32], [18, 19, 20], [40, 41], [62, 63]] });
  battle = go(battle, "acc-a", { action: "fire", cell: 9 }); battle = go(battle, "acc-c", { action: "fire", cell: 30 });
  let bingo = Rules.gameFromBody({ game: { type: "bingo" } }, { fromId: "acc-a", toId: "acc-c" });
  bingo = go(bingo, "acc-c", { action: "join" }); bingo = go(bingo, "acc-a", { action: "card", shuffle: true }); bingo = go(bingo, "acc-c", { action: "card", shuffle: true }); bingo = go(bingo, "acc-a", { action: "start" });
  for (const n of [7, 19, 3, 22]) bingo = go(bingo, bingo.turnSeat === 0 ? "acc-a" : "acc-c", { action: "call", number: n });
  let draw = Rules.gameFromBody({ game: { type: "draw" } }, { fromId: "acc-a", toId: "acc-c" });
  draw = go(draw, "acc-c", { action: "join" }); draw = go(draw, "acc-a", { action: "start" }, { now: Date.now() });
  draw = go(draw, "acc-a", { action: "draw", stroke: { c: "#DB2777", w: 6, p: [150, 100, 850, 500, 150, 900] } });
  let dots = Rules.gameFromBody({ game: { type: "dots" } }, { fromId: "acc-a", toId: "acc-c" });
  dots = go(dots, "acc-c", { action: "join" }); dots = go(dots, "acc-a", { action: "start" });
  for (const l of [0, 4, 20, 8]) dots = go(dots, dots.turnSeat === 0 ? "acc-a" : "acc-c", { action: "line", line: l });
  let snakes = Rules.gameFromBody({ game: { type: "snakes" } }, { fromId: "acc-a", toId: "acc-c" });
  snakes = go(snakes, "acc-c", { action: "join" }); snakes = go(snakes, "acc-a", { action: "start" });
  snakes = go(snakes, "acc-a", { action: "roll" }, { rng: () => 4 }); snakes = go(snakes, "acc-c", { action: "roll" }, { rng: () => 5 });
  return [chess, battle, bingo, draw, dots, snakes];
}

// Nothing off the screen, nothing sideways, on small and large phones, with
// Android's buttons at the bottom.
const SIZES = [{ width: 320, height: 568 }, { width: 360, height: 640 }, { width: 360, height: 780 }, { width: 412, height: 915 }];
async function fits(page, testid, vp, label) {
  const r = await page.evaluate((t) => {
    const root = document.querySelector(`[data-testid=${t}]`);
    const out = [];
    for (const el of root.querySelectorAll("button, svg, [data-testid]")) {
      const b = el.getBoundingClientRect();
      if (!b.width || !b.height) continue;
      out.push({ id: el.dataset.testid || el.tagName + (el.getAttribute("aria-label") ? ":" + el.getAttribute("aria-label") : ""), l: b.left, r: b.right, t: b.top, b: b.bottom });
    }
    const panel = root.lastElementChild;
    return { out, sw: document.scrollingElement.scrollWidth, panelScroll: panel ? panel.scrollHeight - panel.clientHeight : 0 };
  }, testid);
  assert.ok(r.sw <= vp.width + 1, `${label}: the page scrolls sideways (${r.sw})`);
  for (const e of r.out) {
    assert.ok(e.l >= -0.5 && e.r <= vp.width + 0.5, `${label}: ${e.id} is off the side (${e.l}..${e.r})`);
    assert.ok(e.t >= -0.5 && e.b <= vp.height + 0.5, `${label}: ${e.id} is off the bottom or top (${e.t}..${e.b})`);
  }
  return r;
}
for (const vp of SIZES) {
  test(`every game fits ${vp.width}x${vp.height} with the phone's buttons at the bottom`, async () => {
    const at = new Date().toISOString();
    let lu = Rules.newLudo("acc-a");
    lu = Rules.ludoAct(lu, "acc-c", { action: "join" }, lu.version, same, { members: ["acc-a", "acc-c", "acc-d"] });
    lu = Rules.ludoAct(lu, "acc-d", { action: "join" }, lu.version, same, { members: ["acc-a", "acc-c", "acc-d"] });
    lu = Rules.ludoAct(lu, "acc-a", { action: "start" }, lu.version, same);
    lu = Object.assign(lu, { tokens: [0, 5, 56, -1, 3, -1, -1, -1, 20, 52, -1, -1] });
    lu = Rules.ludoAct(lu, "acc-a", { action: "roll" }, lu.version, same, { rng: () => 6 });
    const messages = [
      { id: "gt", chatId: "chat-ravi", from: "acc-a", kind: "game", game: Rules.gameOut(Rules.newTtt("acc-a", "acc-c")), at },
      { id: "gc", chatId: "chat-ravi", from: "acc-a", kind: "game", game: Rules.gameOut(Rules.newC4("acc-a", "acc-c")), at },
      { id: "gl", chatId: "chat-ravi", from: "acc-a", kind: "game", game: Rules.gameOut(lu), at },
      { id: "gw", chatId: "chat-ravi", from: "acc-c", kind: "game", game: { type: "word", day: "2026-12-11", tries: 4, rows: ["xxyxx", "xgyxx", "ggxyg", "ggggg"] }, at },
      ...partyGames().map((r) => ({ id: `p-${r.type}`, chatId: "chat-ravi", from: "acc-a", kind: "game", _raw: r, at })),
      { id: "gsu", chatId: "chat-ravi", from: "acc-c", kind: "game", game: { type: "sudoku", day: "2026-12-11", level: "hard", won: true, seconds: 402, tries: 1, hints: 0 }, at },
      { id: "gem", chatId: "chat-ravi", from: "acc-c", kind: "game", game: { type: "emoji", day: "2026-12-11", won: true, tries: 4, rows: ["ggxgg"], seconds: 41 }, at },
    ];
    const { context, page, errors } = await open({ messages, viewport: vp, inset: 48 });
    const tag = `${vp.width}x${vp.height}`;
    for (const card of ["game-card-ttt", "game-card-c4", "game-card-ludo", "game-card-word", "game-card-chess", "game-card-battle", "game-card-bingo", "game-card-draw", "game-card-dots", "game-card-snakes", "game-card-sudoku", "game-card-emoji"]) {
      const b = await page.getByTestId(card).last().boundingBox();
      assert.ok(b && b.x >= 0 && b.x + b.width <= vp.width, `${tag}: ${card} is off the side`);
    }
    await page.getByTestId("helloo-game-handle").tap();
    await page.getByTestId("games-sheet").waitFor();
    await page.waitForTimeout(400);
    await fits(page, "games-sheet", vp, `${tag} play sheet`);
    if (SHOTS && vp.width === 320) await page.screenshot({ path: path.join(SHOTS, `fit-${tag}-play.png`) });
    await page.keyboard.press("Escape").catch(() => {});
    await page.goBack().catch(() => {});
    await page.waitForTimeout(400);
    if (await page.getByTestId("games-sheet").count()) await page.mouse.click(vp.width / 2, 40);
    await page.waitForTimeout(300);
    for (const [card, sheet] of [["game-card-ttt", "ttt-sheet"], ["game-card-c4", "c4-sheet"], ["game-card-ludo", "ludo-sheet"], ["game-card-chess", "chess-sheet"], ["game-card-battle", "battle-sheet"], ["game-card-bingo", "bingo-sheet"], ["game-card-draw", "draw-sheet"], ["game-card-dots", "dots-sheet"], ["game-card-snakes", "snakes-sheet"]]) {
      await page.getByTestId(card).last().scrollIntoViewIfNeeded();
      await page.getByTestId(card).last().getByTestId("game-card-play").click();
      await page.getByTestId(sheet).waitFor();
      await page.waitForTimeout(400);
      const r = await fits(page, sheet, vp, `${tag} ${sheet}`);
      assert.equal(r.panelScroll <= 1, true, `${tag} ${sheet}: has to scroll to reach its buttons (${r.panelScroll}px)`);
      if (SHOTS && (vp.width === 320 || vp.width === 412)) await page.screenshot({ path: path.join(SHOTS, `fit-${tag}-${sheet}.png`) });
      await page.getByText("Back to chat").click();
      await page.getByTestId(sheet).waitFor({ state: "detached" });
    }
    for (const [kind, screen, close] of [["sudoku", "sudoku-screen", "sudoku-close"], ["emoji", "emoji-screen", "emoji-close"]]) {
      await page.getByTestId("helloo-game-handle").tap();
      await page.getByTestId(`game-${kind}`).click();
      await waitState(page, screen, "playing");
      await page.waitForTimeout(300);
      await fits(page, screen, vp, `${tag} ${kind}`);
      if (SHOTS && (vp.width === 320 || vp.width === 412)) await page.screenshot({ path: path.join(SHOTS, `fit-${tag}-${kind}.png`) });
      await page.getByTestId(close).click();
      await page.getByTestId(screen).waitFor({ state: "detached" });
    }
    await page.getByTestId("game-card-word-play").last().click();
    await waitState(page, "word-screen", "playing");
    await page.waitForTimeout(300);
    await fits(page, "word-screen", vp, `${tag} word`);
    const kb = await page.getByTestId("word-keyboard").boundingBox();
    const keys = await page.getByTestId("word-key-back").boundingBox();
    assert.ok(keys.y + keys.height <= vp.height - 48 + 1, `${tag}: the keyboard sits under the phone's buttons (${JSON.stringify(kb)} ${JSON.stringify(keys)})`);
    if (SHOTS && (vp.width === 320 || vp.width === 412)) await page.screenshot({ path: path.join(SHOTS, `fit-${tag}-word.png`) });
    assert.deepEqual(errors, []);
    await context.close();
  });
}

// ── Chess, Battleship, Bingo, Draw & Guess, Dots, Snakes, Sudoku, Emoji ──
const startFromSheet = async (page, server, kind) => {
  await page.getByTestId("helloo-game-handle").tap();
  await page.getByTestId(`game-${kind}`).click();
  await page.getByTestId(`game-card-${kind}`).last().waitFor();
  return server.msgs.filter((m) => m.kind === "game" && m.game.type === kind).at(-1);
};
const openCard = async (page, kind, sheet) => { await page.getByTestId(`game-card-${kind}`).last().getByTestId("game-card-play").click(); await page.getByTestId(sheet).waitFor(); };

test("Chess: tap a piece to see its moves, tap a dot to move; the other side's move arrives; checkmate", async () => {
  const { context, page, server, other, errors } = await open();
  const gm = await startFromSheet(page, server, "chess");
  await waitState(page, "game-card-chess", "your-turn");
  await openCard(page, "chess", "chess-sheet");
  await page.getByTestId("chess-f2").click();
  assert.equal(await page.getByTestId("chess-f3").evaluate((b) => b.querySelectorAll("span").length > 0), true, "a dot on f3");
  await page.getByTestId("chess-f3").click();
  await waitState(page, "chess-sheet", "their-turn");
  assert.deepEqual(server.moves.at(-1), { from: "f2", to: "f3", version: 0 });
  await other(gm, { from: "e7", to: "e5" });
  await waitState(page, "chess-sheet", "your-turn");
  assert.match(await page.getByTestId("chess-last").innerText(), /e5/);
  await shot(page, "20-chess");
  await page.getByTestId("chess-g2").click(); await page.getByTestId("chess-g4").click();
  await waitState(page, "chess-sheet", "their-turn");
  await other(gm, { from: "d8", to: "h4" });
  await waitState(page, "chess-sheet", "lost");
  assert.match(await page.getByTestId("chess-sheet-say").innerText(), /checkmate/);
  assert.deepEqual(errors, []);
  await context.close();
});

test("Battleship: shuffle and place ships; the fleet stays secret; fire, hit, fire again", async () => {
  const { context, page, server, other, errors } = await open();
  const gm = await startFromSheet(page, server, "battle");
  await openCard(page, "battle", "battle-sheet");
  await waitState(page, "battle-sheet", "setup");
  await page.getByTestId("battle-shuffle").click();
  await shot(page, "21-battle-place");
  await page.getByTestId("battle-ready").click();
  await waitState(page, "battle-sheet", "waiting-ready");
  const placed = server.moves.at(-1);
  assert.equal(placed.action, "place"); assert.equal(placed.ships.length, 5);
  assert.ok(!JSON.stringify(gm.game).includes("fleets"), "the chat's copy has no fleet");
  // Ravi's fleet: a known one, so we know where to hit.
  await other(gm, { action: "place", ships: [[0, 1, 2, 3], [16, 24, 32], [18, 19, 20], [40, 41], [62, 63]] });
  await waitState(page, "battle-sheet", "your-turn");
  await page.getByTestId("sea-0").click();
  await page.waitForFunction(() => /Fire again/.test(document.querySelector("[data-testid=battle-sheet-say]")?.innerText || ""));
  await page.getByTestId("sea-5").click();
  await waitState(page, "battle-sheet", "their-turn");
  assert.equal(server.raw[gm.id].shots[0][0], "x"); assert.equal(server.raw[gm.id].shots[0][5], "o");
  await shot(page, "22-battle-play");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Bingo: fill your card in secret, a friend joins, start, call numbers, lines light up", async () => {
  const { context, page, server, other, errors } = await open();
  const gm = await startFromSheet(page, server, "bingo");
  await openCard(page, "bingo", "bingo-sheet");
  await waitState(page, "bingo-sheet", "making");
  for (let i = 0; i < 25; i++) await page.getByTestId(`bingo-place-${i}`).click();
  await shot(page, "23-bingo-card");
  await page.getByTestId("bingo-ready").click();
  await page.getByTestId("bingo-num-1").waitFor();
  assert.deepEqual(server.moves.at(-1).card, Array.from({ length: 25 }, (_, i) => i + 1));
  assert.ok(!JSON.stringify(gm.game).includes('"card'), "the chat never gets a card");
  await other(gm, { action: "join" });
  await other(gm, { action: "card", shuffle: true });
  await waitState(page, "bingo-sheet", "can-start");
  await page.getByTestId("party-start").click();
  await waitState(page, "bingo-sheet", "your-turn");
  for (const n of [1, 2, 3, 4]) {
    await page.getByTestId(`bingo-num-${n}`).click();
    await waitState(page, "bingo-sheet", "their-turn");
    const pick = [21, 22, 23, 24][n - 1];
    await other(gm, { action: "call", number: pick });
    await waitState(page, "bingo-sheet", "your-turn");
  }
  await page.getByTestId("bingo-num-5").click();
  await waitState(page, "bingo-sheet", "their-turn");
  assert.equal(server.raw[gm.id].marks[0], 1, "the top row is full");
  assert.equal(await page.locator("[data-testid=bingo-card] button").evaluateAll((b) => b.filter((x) => getComputedStyle(x).backgroundColor === "rgb(225, 29, 72)").length), 5, "its five squares light up");
  await shot(page, "24-bingo-play");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Draw & Guess: the drawer sees the word and draws with a finger; the guesser types the word", async () => {
  const { context, page, server, other, cdp, errors } = await open();
  const gm = await startFromSheet(page, server, "draw");
  await openCard(page, "draw", "draw-sheet");
  await other(gm, { action: "join" });
  await page.getByTestId("party-start").click();
  await waitState(page, "draw-sheet", "drawing");
  const word = server.raw[gm.id].hidden.word;
  await page.waitForFunction((w) => (document.querySelector("[data-testid=draw-word]")?.innerText || "").toLowerCase().includes(w), word);
  assert.ok(!JSON.stringify(gm.game).includes(`"${word}"`), "the chat's copy has no word");
  const box = await page.getByTestId("draw-canvas").boundingBox();
  const pts = Array.from({ length: 12 }, (_, i) => ({ x: box.x + 30 + i * 14, y: box.y + 40 + Math.sin(i / 2) * 30 }));
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [pts[0]] });
  for (const p of pts.slice(1)) { await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [p] }); await page.waitForTimeout(40); }
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForFunction(() => document.querySelectorAll("[data-testid=draw-canvas] path").length >= 1);
  await page.waitForTimeout(800);
  const strokes = server.raw[gm.id].strokes;
  assert.equal(strokes.length, 1, "one line reached the server");
  assert.ok(strokes[0].p.length >= 20, `the whole line came through (${strokes[0].p.length / 2} points)`);
  await shot(page, "25-draw-drawing");
  // Ravi guesses it; the round is over; Ravi's turn to draw.
  await other(gm, { action: "guess", text: word });
  await other(gm, { action: "next" });
  await waitState(page, "draw-sheet", "guessing");
  assert.equal(await page.getByTestId("draw-word").count(), 0, "no word for a guesser");
  const word2 = server.raw[gm.id].hidden.word;
  await other(gm, { action: "draw", stroke: { c: "#DB2777", w: 6, p: [100, 100, 500, 500, 900, 100] } });
  await page.getByTestId("draw-input").fill("zzz");
  await page.getByTestId("draw-guess").click();
  await page.waitForFunction(() => /zzz/.test(document.querySelector("[data-testid=draw-guesses]")?.innerText || ""));
  await shot(page, "26-draw-guessing");
  await page.getByTestId("draw-input").fill(word2.toUpperCase());
  await page.getByTestId("draw-guess").click();
  await waitState(page, "draw-sheet", "got-it");
  assert.ok(server.raw[gm.id].scores[0] > 50);
  assert.deepEqual(errors, []);
  await context.close();
});

test("Dots and Boxes and Snakes & Ladders: lines, a closed box, a ladder", async () => {
  const { context, page, server, other, errors } = await open();
  const dg = await startFromSheet(page, server, "dots");
  await openCard(page, "dots", "dots-sheet");
  await other(dg, { action: "join" });
  await page.getByTestId("party-start").click();
  await waitState(page, "dots-sheet", "your-turn");
  await page.getByTestId("dots-line-0").click();
  await waitState(page, "dots-sheet", "their-turn");
  await other(dg, { action: "line", line: 4 });
  await page.getByTestId("dots-line-20").click();
  await waitState(page, "dots-sheet", "their-turn");
  await other(dg, { action: "line", line: 8 });
  await page.getByTestId("dots-line-21").click();
  await waitState(page, "dots-sheet", "your-turn");
  await page.waitForFunction(() => /closed a box/.test(document.querySelector("[data-testid=dots-sheet-say]")?.innerText || ""));
  assert.equal(server.raw[dg.id].boxes[0], "0");
  await shot(page, "27-dots");
  await page.getByText("Back to chat").click();
  const sg = await startFromSheet(page, server, "snakes");
  await openCard(page, "snakes", "snakes-sheet");
  await other(sg, { action: "join" });
  await page.getByTestId("party-start").click();
  await waitState(page, "snakes-sheet", "your-turn");
  server.dice.push(4);
  await page.getByTestId("snakes-roll").click();
  await waitState(page, "snakes-sheet", "their-turn");
  assert.match(await page.getByTestId("snakes-last").innerText(), /up the ladder to 25/);
  await shot(page, "28-snakes");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Sudoku: a wrong number counts, a right one stays, a hint fills one; solve it and send the time", async () => {
  const { context, page, server, errors } = await open();
  await page.getByTestId("helloo-game-handle").tap();
  await page.getByTestId("game-sudoku").click();
  await waitState(page, "sudoku-screen", "playing");
  const tz = await page.evaluate(() => -new Date().getTimezoneOffset());
  const p = Daily.sudokuFor(Word.dayFor(tz), "easy");
  const holes = [...p.givens].map((c, i) => (c === "0" ? i : -1)).filter((i) => i >= 0);
  await page.getByTestId(`su-${holes[0]}`).click();
  await page.getByTestId(`sudoku-key-${(Number(p.solution[holes[0]]) % 9) + 1}`).click();
  await page.waitForFunction(() => /Not that one/.test(document.querySelector("[data-testid=sudoku-say]")?.innerText || ""));
  await page.getByTestId(`sudoku-key-${p.solution[holes[0]]}`).click();
  await page.waitForFunction(([i, d]) => document.querySelector(`[data-testid=su-${i}]`)?.innerText === d, [holes[0], p.solution[holes[0]]]);
  await page.getByTestId(`su-${holes[1]}`).click();
  await page.getByTestId("sudoku-hint").click();
  await page.waitForFunction(([i, d]) => document.querySelector(`[data-testid=su-${i}]`)?.innerText === d, [holes[1], p.solution[holes[1]]]);
  await shot(page, "29-sudoku");
  for (const i of holes.slice(2)) { await page.getByTestId(`su-${i}`).click(); await page.getByTestId(`sudoku-key-${p.solution[i]}`).click(); await page.waitForFunction(([c, d]) => document.querySelector(`[data-testid=su-${c}]`)?.innerText === d, [i, p.solution[i]]); }
  await waitState(page, "sudoku-screen", "won");
  await page.getByTestId("sudoku-share").click();
  await page.getByTestId("sudoku-close").click();
  await page.getByTestId("game-card-sudoku").last().waitFor();
  assert.match(await page.getByTestId("game-card-sudoku").last().innerText(), /You solved it/);
  assert.equal(server.sent.at(-1).game.type, "sudoku");
  assert.deepEqual(errors, []);
  await context.close();
});

test("Emoji movie: five films, the answer only after choosing, the score goes to the chat", async () => {
  const { context, page, server, errors } = await open();
  await page.getByTestId("helloo-game-handle").tap();
  await page.getByTestId("game-emoji").click();
  await waitState(page, "emoji-screen", "playing");
  const tz = await page.evaluate(() => -new Date().getTimezoneOffset());
  const films = Daily.emojiFor(Word.dayFor(tz));
  await shot(page, "30-emoji");
  for (let k = 0; k < 5; k++) {
    await page.waitForFunction((clue) => (document.querySelector("[data-testid=emoji-clue]")?.innerText || "").includes(clue), films[k].clue);
    const options = await page.$$eval("[data-testid^=emoji-option-]", (els) => els.map((e) => e.innerText));
    const want = k === 2 ? options.find((o) => o !== films[k].answer) : films[k].answer;
    await page.getByTestId(`emoji-option-${options.indexOf(want)}`).click();
    if (k === 2) await page.waitForFunction((a) => (document.body.innerText || "").includes(`It was ${a}`), films[k].answer);
  }
  await waitState(page, "emoji-screen", "done");
  assert.equal(await page.getByTestId("emoji-score").innerText(), "4/5");
  await page.getByTestId("emoji-share").click();
  await page.getByTestId("emoji-close").click();
  await page.getByTestId("game-card-emoji").last().waitFor();
  assert.match(await page.getByTestId("game-card-emoji").last().innerText(), /4\/5/);
  assert.deepEqual(errors, []);
  await context.close();
});
