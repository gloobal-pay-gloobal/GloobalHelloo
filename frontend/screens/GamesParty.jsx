// src/screens/GamesParty.jsx
//
// Still more games in a chat (11 Dec 2026): Chess, Battleship, Draw & Guess,
// Bingo, Dots and Boxes, Snakes & Ladders, and two to play alone, Sudoku and
// Emoji movie. The server (GLOOBAL lib/hellooGamesMore.js, lib/hellooDaily.js)
// owns every rule. A Bingo card, a fleet and the word being drawn are each
// player's secret: the chat's copy of the game never holds them; each phone
// asks for its own ("mine") and gets only that.
//
// Just for fun: no money, no bets, no prizes — ever.
import { useState as useStateH53, useEffect as useEffectH52, useRef as useRefH53 } from "react";

// ── Shared ───────────────────────────────────────────────────────────────
var HELLOO_SEAT_FILL = ["#7C3AED", "#059669", "#E11D48", "#2563EB", "#D97706", "#0891B2", "#DB2777", "#65A30D"];
var HELLOO_SEAT_SOFT = ["#EDE9FE", "#D1FAE5", "#FFE4E6", "#DBEAFE", "#FEF3C7", "#CFFAFE", "#FCE7F3", "#ECFCCB"];
function hellooSeat(m) { return m && typeof m.mySeat === "number" ? m.mySeat : -1; }
// "You", or the player's first name, or "Player 2".
function hellooSeatName(m, seat) {
  if (seat === hellooSeat(m)) return "You";
  const id = m && m.game && m.game.seats ? m.game.seats[seat] : "";
  const n = m && m.names && id ? m.names[id] : "";
  return n ? String(n).split(" ")[0] : `Player ${seat + 1}`;
}
// Where a group game stands for this phone.
function hellooPartyState(m) {
  const g = (m && m.game) || {};
  const seat = hellooSeat(m);
  const n = (g.seats || []).length;
  if (!g.status) return "starting";
  if (g.status === "over") return g.winner === "draw" ? "draw" : String(g.winner) === String(seat) ? "won" : "lost";
  if (g.status === "waiting") return seat < 0 ? "can-join" : seat === 0 && n >= 2 ? "can-start" : "waiting";
  if (g.status === "setup") return seat < 0 ? "watching" : g.ready && g.ready[seat] ? "waiting-ready" : "setup";
  if (seat < 0) return "watching";
  return g.turnSeat === seat ? "your-turn" : "their-turn";
}
function hellooSeatChips(m, extra) {
  const g = (m && m.game) || {};
  return <div data-testid="party-seats" style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>{(g.seats || []).map((_, s) => { const turn = g.status === "playing" && g.turnSeat === s; return <span key={s} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 9px", borderRadius: 999, background: HELLOO_SEAT_SOFT[s % 8], border: `2px solid ${turn ? HELLOO_SEAT_FILL[s % 8] : "transparent"}`, fontSize: 12, fontWeight: 800, color: T.ink, maxWidth: "100%" }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: HELLOO_SEAT_FILL[s % 8], flexShrink: 0 }} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hellooSeatName(m, s)}</span>{extra ? extra(s) : null}</span>; })}</div>;
}
// The lobby buttons every group game shares: Join, Start.
function hellooLobbyButtons(state, onAct, busy) {
  if (state === "can-join") return hellooBigButton("Join", () => onAct({ action: "join" }), "party-join", busy);
  if (state === "can-start") return hellooBigButton("Start", () => onAct({ action: "start" }), "party-start", busy);
  return null;
}
function hellooLobbySay(m, state) {
  const n = ((m.game && m.game.seats) || []).length;
  if (state === "can-join") return `${n} in · join in`;
  if (state === "can-start") return `${n} in · start when ready`;
  if (state === "waiting") return hellooSeat(m) === 0 ? "Waiting for someone to join" : "Waiting for the game to start";
  return "";
}
function hellooTurnSay(m, state, yours) {
  const g = (m && m.game) || {};
  if (state === "your-turn") return yours;
  if (state === "their-turn" || state === "watching") return `${hellooSeatName(m, g.turnSeat)}'s turn`;
  if (state === "won") return "You won 🎉";
  if (state === "lost") return `${hellooSeatName(m, Number(g.winner))} won`;
  if (state === "draw") return "A draw";
  return hellooLobbySay(m, state);
}
function hellooSayColor(state) { return state === "your-turn" || state === "won" || state === "can-join" || state === "can-start" || state === "setup" ? "#059669" : T.inkSoft; }
// A card for a group game: picture, players' dots, a line, one button.
function hellooPartyCard(m, kind, title, top, yours) {
  const state = hellooPartyState(m);
  const line = hellooTurnSay(m, state, yours) || "Sending…";
  const act = m.onAct;
  const btn = state === "can-join" ? hellooCardButton("Join", true, act ? () => act({ action: "join" }) : null, "game-card-join")
    : state === "can-start" ? hellooCardButton("Start", true, act ? () => act({ action: "start" }) : null, "game-card-start")
    : state === "won" || state === "lost" || state === "draw" ? hellooCardButton("Again", true, m.onAgain, "game-card-again")
    : hellooCardButton(state === "your-turn" || state === "setup" ? "Play" : "View", state === "your-turn" || state === "setup", m.onPlay, "game-card-play");
  const head = top || <button type="button" onClick={m.onPlay} disabled={!m.onPlay} aria-label="Open the game" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 12, border: "none", background: "linear-gradient(135deg,#F5F3FF,#FDF2F8)", cursor: m.onPlay ? "pointer" : "default", textAlign: "left" }}><HellooGameArt kind={kind} size={46} /><span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>{((m.game && m.game.seats) || []).map((_, s) => <span key={s} title={hellooSeatName(m, s)} style={{ width: 20, height: 20, borderRadius: "50%", background: HELLOO_SEAT_FILL[s % 8], border: "2px solid #fff", boxShadow: s === hellooSeat(m) ? `0 0 0 2px ${HELLOO_SEAT_FILL[s % 8]}` : "none", fontSize: 8, fontWeight: 900, color: "#fff", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{s === hellooSeat(m) ? "YOU" : ""}</span>)}</span></button>;
  return hellooCardShell(`game-card-${kind}`, state, head, title, line, hellooSayColor(state), btn);
}
function hellooMmss(sec) { const s = Math.max(0, Math.round(Number(sec) || 0)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; }

// Asks for this phone's secret part when the game opens, and again whenever
// it may have changed (the game starts, a round turns, a card is set).
function HellooMineLoader({ id, k, load, children }) {
  useEffectH52(() => { if (id) load(id); }, [id, k]);
  return children;
}

// ── Snakes & Ladders ─────────────────────────────────────────────────────
var HELLOO_SNAKE_JUMPS = { 4: 25, 13: 46, 33: 49, 42: 63, 50: 69, 62: 81, 74: 92, 27: 5, 40: 3, 43: 18, 54: 31, 66: 45, 76: 58, 89: 53, 99: 41 };
function hellooSnakeSpot(n, u) { const i = n - 1; const r = Math.floor(i / 10); const c = r % 2 === 0 ? i % 10 : 9 - (i % 10); return [(c + 0.5) * u, (9 - r + 0.5) * u]; }
function HellooSnakesBoard({ size = 300, pos = [], mySeat = -1 }) {
  const u = size / 10;
  const cells = [];
  for (let n = 1; n <= 100; n++) { const [x, y] = hellooSnakeSpot(n, u); const r = Math.floor((n - 1) / 10), c = Math.round(x / u - 0.5); cells.push(<g key={n}><rect x={x - u / 2} y={y - u / 2} width={u} height={u} fill={(r + c) % 2 ? "#FEF3C7" : "#FFFBEB"} /><text x={x - u / 2 + 2.5} y={y - u / 2 + u * 0.3} fontSize={u * 0.26} fontWeight="700" fill="#A8A29E">{n}</text></g>); }
  const jumps = Object.entries(HELLOO_SNAKE_JUMPS).map(([a, b], k) => {
    a = Number(a);
    const [x1, y1] = hellooSnakeSpot(a, u), [x2, y2] = hellooSnakeSpot(b, u);
    if (b > a) {
      const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); const ox = (-dy / len) * u * 0.18, oy = (dx / len) * u * 0.18; const rungs = Math.max(2, Math.round(len / (u * 0.55)));
      return <g key={`j${a}`} stroke="#B45309" strokeLinecap="round"><line x1={x1 + ox} y1={y1 + oy} x2={x2 + ox} y2={y2 + oy} strokeWidth={u * 0.09} /><line x1={x1 - ox} y1={y1 - oy} x2={x2 - ox} y2={y2 - oy} strokeWidth={u * 0.09} />{Array.from({ length: rungs }, (_, q) => { const t = (q + 0.5) / rungs; return <line key={q} x1={x1 + dx * t + ox} y1={y1 + dy * t + oy} x2={x1 + dx * t - ox} y2={y1 + dy * t - oy} strokeWidth={u * 0.07} />; })}</g>;
    }
    const mx = (x1 + x2) / 2; const bend = u * 0.9 * (k % 2 ? 1 : -1); const col = ["#16A34A", "#DC2626", "#7C3AED", "#0891B2"][k % 4];
    return <g key={`j${a}`}><path d={`M${x1} ${y1} C${mx + bend} ${y1 + (y2 - y1) * 0.25}, ${mx - bend} ${y1 + (y2 - y1) * 0.75}, ${x2} ${y2}`} stroke={col} strokeWidth={u * 0.2} fill="none" strokeLinecap="round" opacity="0.9" /><circle cx={x1} cy={y1} r={u * 0.2} fill={col} /><circle cx={x1 - u * 0.07} cy={y1 - u * 0.05} r={u * 0.04} fill="#fff" /><circle cx={x1 + u * 0.07} cy={y1 - u * 0.05} r={u * 0.04} fill="#fff" /></g>;
  });
  const tokens = pos.map((p, s) => {
    if (!p) return null;
    const [x, y] = hellooSnakeSpot(p, u);
    const same = pos.slice(0, s).filter((q) => q === p).length;
    return <g key={`t${s}`}>{s === mySeat ? <circle cx={x + same * u * 0.18} cy={y - same * u * 0.18} r={u * 0.42} fill="none" stroke={HELLOO_SEAT_FILL[s]} strokeWidth={u * 0.07} /> : null}<circle cx={x + same * u * 0.18} cy={y - same * u * 0.18} r={u * 0.3} fill={HELLOO_SEAT_FILL[s]} stroke="#fff" strokeWidth={u * 0.08} /></g>;
  });
  return <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ borderRadius: 12, boxShadow: "0 4px 16px rgba(15,12,35,0.15)", display: "block" }} aria-label="Snakes and Ladders board" role="img">{cells}{jumps}{tokens}</svg>;
}
function hellooSnakesLast(m) {
  const l = m.game && m.game.last;
  if (!l || l.kind !== "roll") return "";
  const who = hellooSeatName(m, l.seat);
  if (l.via === "ladder") return `${who} rolled ${l.dice}: up the ladder to ${l.to} 🪜`;
  if (l.via === "snake") return `${who} rolled ${l.dice}: down the snake to ${l.to} 🐍`;
  if (l.via === "stay") return `${who} rolled ${l.dice}: needs exactly ${100 - l.from}`;
  return `${who} rolled ${l.dice}: on ${l.to}`;
}
function HellooSnakesCard({ m }) { return hellooPartyCard(m, "snakes", "Snakes & Ladders", null, "Your turn · roll"); }
function HellooSnakesSheet({ m, onAct, onClose, onAgain, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const state = hellooPartyState(m);
  const { w, h } = hellooViewport();
  const size = Math.max(220, Math.min(340, w - 32, h - 330));
  const say = hellooTurnSay(m, state, "Your turn · roll the dice");
  const buttons = hellooLobbyButtons(state, onAct, busy) || (state === "your-turn" ? hellooBigButton("Roll", () => onAct({ action: "roll" }), "snakes-roll", busy) : (state === "won" || state === "lost") && onAgain ? hellooBigButton("New game", onAgain, "snakes-again") : null);
  return <HellooBoardFrame testid="snakes-sheet" label="Snakes & Ladders" title="Snakes & Ladders" sub="exactly 100 wins" state={state} say={busy ? "Sending…" : say} sayColor={hellooSayColor(state)} error={error} onClose={onClose} buttons={buttons}><div style={{ display: "flex", justifyContent: "center" }}><HellooSnakesBoard size={size} pos={g.pos || []} mySeat={hellooSeat(m)} /></div><div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 10 }}><HellooLudoDice value={g.dice || 0} size={36} color={g.last ? HELLOO_SEAT_FILL[g.last.seat % 8] : "#7C3AED"} /><span data-testid="snakes-last" style={{ fontSize: 13, fontWeight: 700, color: T.inkSoft, minWidth: 0 }}>{hellooSnakesLast(m) || "Roll to start: a 6 rolls again"}</span></div><div style={{ marginTop: 10 }}>{hellooSeatChips(m, (s) => <span style={{ fontWeight: 700, color: T.inkSoft }}>· {(g.pos || [])[s] || 0}</span>)}</div></HellooBoardFrame>;
}

// ── Dots and Boxes ───────────────────────────────────────────────────────
// 40 lines: 0-19 across (r*4+c), 20-39 down (20+r*5+c). Boxes r*4+c.
function hellooDotsLine(i) { return i < 20 ? { across: true, r: Math.floor(i / 4), c: i % 4 } : { across: false, r: Math.floor((i - 20) / 5), c: (i - 20) % 5 }; }
function HellooDotsBoard({ m, size = 280, onLine, disabled }) {
  const g = (m && m.game) || {};
  const edges = g.edges || ".".repeat(40), boxes = g.boxes || ".".repeat(16);
  const pad = 14, gap = size / 4, full = size + pad * 2;
  const lastLine = g.last && g.last.kind === "line" ? g.last.line : -1;
  const lines = [];
  const taps = [];
  for (let i = 0; i < 40; i++) {
    const L = hellooDotsLine(i);
    const x1 = pad + L.c * gap, y1 = pad + L.r * gap, x2 = L.across ? x1 + gap : x1, y2 = L.across ? y1 : y1 + gap;
    const who = edges[i];
    if (who !== ".") lines.push(<line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={HELLOO_SEAT_FILL[Number(who) % 8]} strokeWidth={i === lastLine ? 7 : 5} strokeLinecap="round" />);
    else if (onLine) {
      const tw = L.across ? gap * 0.72 : 30, th = L.across ? 30 : gap * 0.72;
      taps.push(<button key={i} type="button" data-testid={`dots-line-${i}`} aria-label={`Draw line ${i + 1}`} disabled={disabled} onClick={() => onLine(i)} style={{ position: "absolute", left: (x1 + x2) / 2 - tw / 2, top: (y1 + y2) / 2 - th / 2, width: tw, height: th, border: "none", background: "transparent", padding: 0, cursor: disabled ? "default" : "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}><span style={{ width: L.across ? "70%" : 3, height: L.across ? 3 : "70%", borderRadius: 2, background: disabled ? "transparent" : "rgba(124,58,237,0.16)" }} /></button>);
    }
  }
  const boxEls = [];
  for (let i = 0; i < 16; i++) { if (boxes[i] === ".") continue; const s = Number(boxes[i]); const r = Math.floor(i / 4), c = i % 4; boxEls.push(<g key={`b${i}`}><rect x={pad + c * gap} y={pad + r * gap} width={gap} height={gap} fill={HELLOO_SEAT_SOFT[s % 8]} /><text x={pad + c * gap + gap / 2} y={pad + r * gap + gap / 2 + gap * 0.09} textAnchor="middle" fontSize={gap * 0.24} fontWeight="900" fill={HELLOO_SEAT_FILL[s % 8]}>{hellooSeatName(m, s).slice(0, 5)}</text></g>); }
  return <div style={{ position: "relative", width: full, height: full }}><svg width={full} height={full} style={{ position: "absolute", inset: 0 }} aria-hidden="true">{boxEls}{lines}{Array.from({ length: 25 }, (_, i) => <circle key={i} cx={pad + (i % 5) * gap} cy={pad + Math.floor(i / 5) * gap} r="5.5" fill="#1F1535" />)}</svg>{taps}</div>;
}
function HellooDotsCard({ m }) { return hellooPartyCard(m, "dots", "Dots and Boxes", null, "Your turn · draw a line"); }
function HellooDotsSheet({ m, onAct, onClose, onAgain, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const state = hellooPartyState(m);
  const { w, h } = hellooViewport();
  const size = Math.max(180, Math.min(300, w - 72, h - 360));
  const closed = g.last && g.last.kind === "line" && g.last.closed && g.last.seat === hellooSeat(m) && state === "your-turn";
  const say = closed ? "You closed a box · go again" : hellooTurnSay(m, state, "Your turn · tap between two dots");
  const buttons = hellooLobbyButtons(state, onAct, busy) || ((state === "won" || state === "lost" || state === "draw") && onAgain ? hellooBigButton("New game", onAgain, "dots-again") : null);
  return <HellooBoardFrame testid="dots-sheet" label="Dots and Boxes" title="Dots and Boxes" sub="close a box, go again" state={state} say={busy ? "Sending…" : say} sayColor={hellooSayColor(state)} error={error} onClose={onClose} buttons={buttons}><div style={{ marginBottom: 8 }}>{hellooSeatChips(m, (s) => <b style={{ color: HELLOO_SEAT_FILL[s % 8] }}>{(g.scores || [])[s] || 0}</b>)}</div><div style={{ display: "flex", justifyContent: "center" }}><HellooDotsBoard m={m} size={size} disabled={busy || state !== "your-turn"} onLine={g.status === "playing" ? (line) => onAct({ action: "line", line }) : null} /></div></HellooBoardFrame>;
}

// ── Chess ────────────────────────────────────────────────────────────────
var HELLOO_CHESS_GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
var HELLOO_CHESS_FONT = "'Noto Sans Symbols 2','Segoe UI Symbol','DejaVu Sans','Apple Symbols',serif";
function hellooChessSq(i) { return "abcdefgh"[i % 8] + (8 - Math.floor(i / 8)); }
function HellooChessBoard({ g, size = 300, flip = false, picked = "", onSquare, disabled }) {
  const u = size / 8;
  const board = (g && g.board) || "";
  const legal = (g && g.legal) || {};
  const targets = picked ? legal[picked] || [] : [];
  const last = g && g.last ? [g.last.from, g.last.to] : [];
  const order = Array.from({ length: 64 }, (_, k) => (flip ? 63 - k : k));
  return <div style={{ width: size, height: size, display: "grid", gridTemplateColumns: "repeat(8, 1fr)", borderRadius: 10, overflow: "hidden", boxShadow: "0 4px 16px rgba(15,12,35,0.18)" }}>{order.map((i, k) => {
    const sq = hellooChessSq(i); const ch = board[i] || "."; const dark = (Math.floor(i / 8) + (i % 8)) % 2 === 1; const isT = targets.includes(sq); const white = ch !== "." && ch === ch.toUpperCase();
    const inCheck = g && g.check && ch === (g.turn === "x" ? "K" : "k");
    return <button key={sq} type="button" data-testid={onSquare ? `chess-${sq}` : undefined} aria-label={sq} disabled={disabled || !onSquare} onClick={() => onSquare && onSquare(sq)} style={{ position: "relative", padding: 0, border: "none", width: u, height: u, background: sq === picked ? "#A78BFA" : inCheck ? "#FCA5A5" : last.includes(sq) ? (dark ? "#C4B26A" : "#E8DC8E") : dark ? "#8B6CC1" : "#EDE7F8", display: "flex", alignItems: "center", justifyContent: "center", cursor: onSquare && !disabled ? "pointer" : "default" }}>{k % 8 === 0 ? <span style={{ position: "absolute", left: 2, top: 1, fontSize: u * 0.2, fontWeight: 800, color: dark ? "#EDE7F8" : "#8B6CC1" }}>{sq[1]}</span> : null}{k >= 56 ? <span style={{ position: "absolute", right: 2, bottom: 0, fontSize: u * 0.2, fontWeight: 800, color: dark ? "#EDE7F8" : "#8B6CC1" }}>{sq[0]}</span> : null}{ch !== "." ? <span style={{ fontSize: u * 0.78, lineHeight: 1, color: white ? "#fff" : "#1F1535", WebkitTextStroke: white ? `${Math.max(1, u * 0.035)}px #1F1535` : "0", fontFamily: HELLOO_CHESS_FONT }}>{HELLOO_CHESS_GLYPH[ch.toLowerCase()]}{"︎"}</span> : null}{isT ? ch !== "." ? <span style={{ position: "absolute", inset: 3, borderRadius: "50%", border: `${u * 0.08}px solid rgba(91,33,182,0.55)` }} /> : <span style={{ position: "absolute", width: u * 0.3, height: u * 0.3, borderRadius: "50%", background: "rgba(91,33,182,0.45)" }} /> : null}</button>;
  })}</div>;
}
function hellooChessState(m) {
  const g = (m && m.game) || {};
  if (!g.status) return "starting";
  if (g.status === "over") return g.winner === "draw" ? "draw" : g.winner === m.myMark ? "won" : m.myMark ? "lost" : "over";
  if (!m.myMark) return "watching";
  return g.turn === m.myMark ? "your-turn" : "their-turn";
}
var HELLOO_CHESS_REASON = { checkmate: "checkmate", resigned: "resigned", stalemate: "stalemate: no move left", repetition: "the same position three times", material: "not enough pieces to win", fifty: "fifty moves without a capture" };
// The other player's first name: from the group's names in a cup game,
// else the person this chat is with.
function hellooChessOpp(m, person) {
  const g = (m && m.game) || {};
  const names = (m && m.names) || {};
  if (g.cup || !person) return (m.myMark === "x" ? names[g.o] : m.myMark === "o" ? names[g.x] : "") || "Them";
  return hellooFirstName(person);
}
// "Rated · +16", what the game did to your rating.
function hellooChessDelta(m) {
  const g = (m && m.game) || {};
  if (!g.delta || !m.myMark) return "";
  const d = Number(g.delta[m.myMark]) || 0;
  return `${d >= 0 ? "+" : "−"}${Math.abs(d)}`;
}
function HellooChessCard({ m, person }) {
  const g = m.game || {};
  const state = hellooChessState(m);
  const first = hellooChessOpp(m, person);
  const names = m.names || {};
  const pair = `${names[g.x] || "White"} vs ${names[g.o] || "Black"}`;
  const delta = hellooChessDelta(m);
  const line = { "your-turn": [`Your turn · move ${Math.floor((g.moves || 0) / 2) + 1}`, "#059669"], "their-turn": [`${first}'s turn`, T.inkFaint], won: [`You won 🎉${delta ? ` · ${delta}` : ""}`, "#059669"], lost: [`${first} won${delta ? ` · ${delta}` : ""}`, T.inkSoft], draw: [`A draw${delta ? ` · ${delta}` : ""}`, T.inkSoft], watching: [g.cup ? pair : "Chess", T.inkFaint], over: [g.cup ? `${pair} · ${g.winner === "draw" ? "½–½" : g.winner === "x" ? "1–0" : "0–1"}` : "Game over", T.inkSoft], starting: ["Sending…", T.inkFaint] }[state];
  // A cup's game is small: a group can hold many of them.
  const side = (id, white) => <span style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: (g.winner === (white ? "x" : "o")) ? 900 : 700, color: T.ink, minWidth: 0 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: white ? "#fff" : "#1F1535", border: "1.5px solid #1F1535", flexShrink: 0 }} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{names[id] || (white ? "White" : "Black")}</span></span>;
  if (g.cup) {
    const cupTop = <button type="button" onClick={m.onPlay} disabled={!m.onPlay} aria-label="Open the board" style={{ display: "flex", alignItems: "center", gap: 10, width: "100%", padding: 10, border: "none", background: "linear-gradient(135deg,#EDE9FE,#FCE7F3)", cursor: m.onPlay ? "pointer" : "default", textAlign: "left", fontFamily: T.fontBody }}><span style={{ pointerEvents: "none", flexShrink: 0 }}><HellooChessBoard g={g} size={68} flip={m.myMark === "o"} /></span><span style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 5 }}><span style={{ alignSelf: "flex-start", padding: "1px 7px", borderRadius: 999, background: "#6D28D9", color: "#fff", fontSize: 10, fontWeight: 900 }}>🏆 Round {g.cupRound} · board {g.cupBoard}</span>{side(g.x, true)}{side(g.o, false)}</span></button>;
    const done = state === "won" || state === "lost" || state === "draw" || state === "over";
    return hellooCardShell("game-card-chess", state, cupTop, "Cup game", line[0], line[1], done ? hellooCardButton("Cup", true, m.onCup, "game-card-cup") : hellooCardButton(state === "your-turn" ? "Play" : "View", state === "your-turn", m.onPlay, "game-card-play"));
  }
  const top = <button type="button" onClick={m.onPlay} disabled={!m.onPlay} aria-label="Open the board" style={{ position: "relative", display: "flex", justifyContent: "center", width: "100%", padding: 10, border: "none", background: "#EDE9FE", cursor: m.onPlay ? "pointer" : "default" }}><span style={{ pointerEvents: "none" }}><HellooChessBoard g={g} size={150} flip={m.myMark === "o"} /></span>{g.rated ? <span data-testid="chess-card-rated" style={{ position: "absolute", top: 8, right: 8, padding: "2px 7px", borderRadius: 999, background: g.cup ? "#6D28D9" : "#fff", color: g.cup ? "#fff" : "#6D28D9", fontSize: 10, fontWeight: 900, boxShadow: "0 1px 4px rgba(0,0,0,0.15)" }}>{g.cup ? `🏆 R${g.cupRound}` : "Rated"}</span> : null}</button>;
  const over = state === "won" || state === "lost" || state === "draw" || state === "over";
  const title = g.cup ? `Cup · round ${g.cupRound} · board ${g.cupBoard}` : g.rated ? "Chess · rated" : "Chess";
  const button = over ? (g.cup ? hellooCardButton("Cup", true, m.onCup, "game-card-cup") : hellooCardButton("Again", true, m.onAgain, "game-card-again")) : hellooCardButton(state === "your-turn" ? "Play" : "View", state === "your-turn", m.onPlay, "game-card-play");
  return hellooCardShell("game-card-chess", state, top, title, line[0], line[1], button);
}
function HellooChessSheet({ m, person, onMove, onClose, onAgain, onCup, onRanks, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const state = hellooChessState(m);
  const first = hellooChessOpp(m, person);
  const delta = hellooChessDelta(m);
  const [picked, setPicked] = useStateH53("");
  const [resign, setResign] = useStateH53(false);
  useEffectH52(() => { setPicked(""); }, [g.version]);
  const mine = (ch) => ch && ch !== "." && (m.myMark === "x" ? ch === ch.toUpperCase() : ch === ch.toLowerCase());
  const tap = (sq) => {
    if (state !== "your-turn") return;
    const idx = "abcdefgh".indexOf(sq[0]) + (8 - Number(sq[1])) * 8;
    if (picked && ((g.legal || {})[picked] || []).includes(sq)) { onMove({ from: picked, to: sq }); setPicked(""); return; }
    setPicked(mine(g.board[idx]) && (g.legal || {})[sq] ? sq : "");
  };
  const { w, h } = hellooViewport();
  const size = Math.max(224, Math.min(344, w - 32, h - 300));
  const reason = HELLOO_CHESS_REASON[g.reason] || "";
  const say = { "your-turn": g.check ? "Check! Your turn" : `Your turn · you are ${m.myMark === "o" ? "Black" : "White"}`, "their-turn": `Waiting for ${first}…`, won: `You won 🎉 · ${reason}`, lost: `${first} won · ${reason}`, draw: `A draw · ${reason}`, watching: "Chess", over: "Game over", starting: "Starting…" }[state];
  const over = state === "won" || state === "lost" || state === "draw" || state === "over";
  const buttons = over ? (g.cup ? (onCup ? hellooBigButton("Back to the cup", onCup, "chess-cup") : null) : onAgain ? hellooBigButton("New game", onAgain, "chess-again") : null) : m.myMark ? <button type="button" data-testid="chess-resign" onClick={() => { if (resign) { onMove({ action: "resign" }); setResign(false); } else setResign(true); }} className="v2-tap" style={{ flex: 1, minHeight: 48, borderRadius: 999, border: `1px solid ${T.line}`, background: resign ? T.negative : T.surface, color: resign ? "#fff" : T.negative, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{resign ? "Yes, resign" : "Resign"}</button> : null;
  const lastText = g.last && g.last.san ? `${g.moves % 2 === 1 ? "White" : "Black"} played ${g.last.san}` : "White moves first";
  const names = m.names || {};
  const badge = g.rated || onRanks ? <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "-2px 0 8px" }}>{g.rated ? <span data-testid="chess-rated" style={{ padding: "3px 9px", borderRadius: 999, background: g.cup ? "#6D28D9" : T.accentSoft, color: g.cup ? "#fff" : T.accent, fontSize: 11, fontWeight: 900 }}>{g.cup ? `🏆 Cup · round ${g.cupRound} · board ${g.cupBoard}` : "Rated"}</span> : <span style={{ padding: "3px 9px", borderRadius: 999, background: T.surfaceAlt, color: T.inkSoft, fontSize: 11, fontWeight: 800 }}>Friendly</span>}{over && delta ? <span data-testid="chess-delta" style={{ padding: "3px 9px", borderRadius: 999, background: delta[0] === "+" ? "#DCFCE7" : "#FFE4E6", color: delta[0] === "+" ? "#047857" : "#BE123C", fontSize: 11, fontWeight: 900 }}>Rating {delta}</span> : null}<span style={{ flex: 1 }} />{onRanks ? <button type="button" data-testid="chess-ranks" onClick={onRanks} className="v2-tap" style={{ padding: "3px 10px", borderRadius: 999, border: "none", background: T.surfaceAlt, color: T.accent, fontSize: 11.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>📈 Ratings</button> : null}</div> : null;
  const sub = m.myMark ? `you vs ${first}` : `${names[g.x] || "White"} vs ${names[g.o] || "Black"}`;
  return <HellooBoardFrame testid="chess-sheet" label="Chess" title="Chess" sub={sub} state={state} say={busy ? "Sending your move…" : say} sayColor={state === "your-turn" || state === "won" ? "#059669" : T.inkSoft} error={error} onClose={onClose} buttons={buttons}>{badge}<div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 800, color: T.inkSoft, margin: "0 2px 6px", gap: 8 }}><span>{m.myMark ? first : names[g.o] || "Black"} · {m.myMark === "o" ? "White" : "Black"}</span><span data-testid="chess-last" style={{ color: T.inkFaint, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{lastText}</span></div><div style={{ display: "flex", justifyContent: "center" }}><HellooChessBoard g={g} size={size} flip={m.myMark === "o"} picked={picked} onSquare={tap} disabled={busy || state !== "your-turn"} /></div></HellooBoardFrame>;
}

// ── Bingo ────────────────────────────────────────────────────────────────
var HELLOO_BINGO_LINES = (() => { const l = []; for (let r = 0; r < 5; r++) l.push([0, 1, 2, 3, 4].map((c) => r * 5 + c)); for (let c = 0; c < 5; c++) l.push([0, 1, 2, 3, 4].map((r) => r * 5 + c)); l.push([0, 6, 12, 18, 24], [4, 8, 12, 16, 20]); return l; })();
function hellooBingoLetters(n, small = false, tight = false) {
  const sz = small ? 15 : tight ? 32 : 44;
  return <span style={{ display: "inline-flex", gap: small ? 2 : 7 }}>{"BINGO".split("").map((l, i) => <span key={i} style={{ width: sz, height: sz, borderRadius: small ? 4 : 13, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: small ? 10 : tight ? 19 : 25, fontWeight: 900, fontFamily: T.fontDisplay, background: i < n ? (small ? "#E11D48" : "linear-gradient(135deg,#F43F5E,#BE123C)") : T.surfaceAlt, color: i < n ? "#fff" : small ? T.inkFaint : "#CBD5E1" }}>{l}</span>)}</span>;
}
function HellooBingoCard({ m }) { return hellooPartyCard(m, "bingo", `Bingo · ${((m.game && m.game.seats) || []).length} playing`, null, "Your turn to call"); }
function HellooBingoSheet({ m, mine, onAct, onClose, onAgain, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const state = hellooPartyState(m);
  const seat = hellooSeat(m);
  const card = mine && mine.card;
  const [draft, setDraft] = useStateH53([]);
  const { w, h } = hellooViewport();
  const short = h < 700;
  const cell = Math.floor(Math.max(30, Math.min(60, (w - 60) / 5, (h - 470) / 5)));
  const called = g.called || [];
  const lit = card ? new Set(HELLOO_BINGO_LINES.filter((l) => l.every((i) => called.includes(card[i]))).flat()) : new Set();
  const making = g.status === "waiting" && seat >= 0 && !card;
  const grid = (cells) => <div style={{ display: "flex", justifyContent: "center" }}><div data-testid="bingo-card" style={{ display: "grid", gridTemplateColumns: `repeat(5, ${cell}px)`, gap: 5, padding: 6, borderRadius: 16, background: "#FFF1F2" }}>{cells}</div></div>;
  let body;
  if (making) {
    const next = draft.length + 1;
    body = <>{grid(Array.from({ length: 25 }, (_, i) => { const n = draft.indexOf(i) + 1; return <button key={i} type="button" data-testid={`bingo-place-${i}`} disabled={Boolean(n) || busy} onClick={() => setDraft((d) => (d.length < 25 && !d.includes(i) ? d.concat([i]) : d))} style={{ width: cell, height: cell, borderRadius: 12, border: n ? "none" : "2px dashed #FDA4AF", background: n ? "#fff" : "transparent", fontSize: cell * 0.4, fontWeight: 900, fontFamily: T.fontDisplay, color: T.ink, boxSizing: "border-box", cursor: "pointer", padding: 0 }}>{n || ""}</button>; }))}<div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 10, flexWrap: "wrap" }}><button type="button" data-testid="bingo-shuffle" disabled={busy} onClick={() => onAct({ action: "card", shuffle: true })} className="v2-tap" style={{ padding: "8px 14px", borderRadius: 999, border: "none", background: T.surfaceAlt, fontSize: 13, fontWeight: 800, color: T.inkSoft, cursor: "pointer", fontFamily: T.fontBody }}>🔀 Shuffle for me</button>{draft.length ? <button type="button" onClick={() => setDraft([])} className="v2-tap" style={{ padding: "8px 14px", borderRadius: 999, border: "none", background: T.surfaceAlt, fontSize: 13, fontWeight: 800, color: T.inkSoft, cursor: "pointer", fontFamily: T.fontBody }}>Start again</button> : null}{next <= 25 ? <span style={{ padding: "8px 14px", borderRadius: 999, background: "#EDE9FE", fontSize: 13, fontWeight: 800, color: "#6D28D9" }}>Next: {next}</span> : null}</div></>;
  } else if (card) {
    body = <>{g.status === "playing" || g.status === "over" ? <div style={{ display: "flex", justifyContent: "center", marginBottom: short ? 6 : 10 }}>{hellooBingoLetters((g.marks || [])[seat] || 0, false, short)}</div> : null}{grid(card.map((n, i) => { const c = called.includes(n); const line = lit.has(i); const can = state === "your-turn" && !c && !busy; return <button key={i} type="button" data-testid={`bingo-num-${n}`} disabled={!can} onClick={() => onAct({ action: "call", number: n })} style={{ width: cell, height: cell, borderRadius: 12, border: called[called.length - 1] === n ? "2.5px solid #7C3AED" : "none", background: line ? "#E11D48" : c ? "#FDA4AF" : "#fff", color: line ? "#fff" : c ? "#881337" : T.ink, fontSize: cell * 0.4, fontWeight: 900, fontFamily: T.fontDisplay, position: "relative", boxShadow: c ? "none" : "0 1px 3px rgba(15,12,35,0.12)", cursor: can ? "pointer" : "default", padding: 0, boxSizing: "border-box" }}>{n}{c && !line ? <span style={{ position: "absolute", left: "18%", right: "18%", top: "50%", height: 3, borderRadius: 2, background: "#881337", transform: "rotate(-35deg)" }} /> : null}</button>; }))}</>;
  } else {
    body = <div style={{ textAlign: "center", padding: "18px 0", fontSize: 13, fontWeight: 700, color: T.inkFaint }}>{seat < 0 ? "Join to get a card" : "Loading your card…"}</div>;
  }
  const lastCall = g.last && g.last.kind === "call" ? `${hellooSeatName(m, g.last.seat)} called ${g.last.number}` : "";
  const readyLine = g.status === "waiting" ? (g.seats || []).map((_, s) => `${hellooSeatName(m, s)} ${(g.ready || [])[s] ? "ready" : "filling a card"}`).join(" · ") : "";
  const say = making ? (draft.length < 25 ? "Tap the squares in any order: 1, 2, 3…" : "Card full · tap Ready") : state === "your-turn" ? "Your turn · tap a number to call it" : g.status === "waiting" && seat >= 0 && !(g.ready || [])[seat] ? "Make your card" : hellooTurnSay(m, state, "");
  const buttons = making ? hellooBigButton("Ready", draft.length === 25 ? () => { const c = Array(25); draft.forEach((sq, k) => { c[sq] = k + 1; }); onAct({ action: "card", card: c }); setDraft([]); } : null, "bingo-ready", busy || draft.length < 25)
    : hellooLobbyButtons(state, onAct, busy) || ((state === "won" || state === "lost") && onAgain ? hellooBigButton("New game", onAgain, "bingo-again") : null);
  return <HellooBoardFrame testid="bingo-sheet" label="Bingo" title={making ? "Make your card" : "Bingo"} sub={making ? "only you see it" : `${(g.seats || []).length} playing`} state={making ? "making" : state} say={busy ? "Sending…" : say} sayColor={hellooSayColor(making ? "setup" : state)} error={error} onClose={onClose} buttons={buttons}>{body}{called.length ? <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: short ? 6 : 10, overflow: "hidden" }}><span style={{ fontSize: 11.5, fontWeight: 800, color: T.inkFaint, flexShrink: 0 }}>Called</span>{called.slice().reverse().slice(0, 8).map((n, i) => <span key={n} style={{ minWidth: 26, height: 26, borderRadius: 99, display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, background: i === 0 ? "#7C3AED" : T.surfaceAlt, color: i === 0 ? "#fff" : T.inkSoft, flexShrink: 0 }}>{n}</span>)}</div> : null}{lastCall || readyLine ? <div data-testid="bingo-last" style={{ fontSize: 11.5, fontWeight: 700, color: T.inkFaint, marginTop: 4, textAlign: called.length ? "left" : "center" }}>{lastCall || readyLine}</div> : null}{g.status !== "waiting" ? <div style={{ marginTop: short ? 6 : 10 }}>{hellooSeatChips(m, (s) => hellooBingoLetters((g.marks || [])[s] || 0, true))}</div> : <div style={{ marginTop: 10 }}>{hellooSeatChips(m)}</div>}</HellooBoardFrame>;
}

// ── Battleship ───────────────────────────────────────────────────────────
var HELLOO_SEA = 8, HELLOO_FLEET = [4, 3, 3, 2, 2];
function hellooRandomFleet() {
  for (;;) {
    const used = new Set(); const fleet = []; let ok = true;
    for (const size of HELLOO_FLEET) {
      let placed = false;
      for (let t = 0; t < 200 && !placed; t++) {
        const across = Math.random() < 0.5;
        const r = Math.floor(Math.random() * (across ? HELLOO_SEA : HELLOO_SEA - size + 1)), c = Math.floor(Math.random() * (across ? HELLOO_SEA - size + 1 : HELLOO_SEA));
        const cells = Array.from({ length: size }, (_, k) => (across ? r * HELLOO_SEA + c + k : (r + k) * HELLOO_SEA + c));
        if (cells.some((x) => used.has(x))) continue;
        cells.forEach((x) => used.add(x)); fleet.push(cells); placed = true;
      }
      if (!placed) { ok = false; break; }
    }
    if (ok) return fleet;
  }
}
function HellooSea({ size, shots = "", fleet = null, onCell, disabled, label, testid }) {
  const u = Math.floor(size / 8);
  const ships = new Set((fleet || []).flat());
  return <div><div style={{ fontSize: 11, fontWeight: 800, color: T.inkFaint, margin: "0 2px 4px", letterSpacing: 0.4 }}>{label}</div><div data-testid={testid} style={{ display: "grid", gridTemplateColumns: `repeat(8, ${u}px)`, gap: 1, padding: 1, borderRadius: 10, overflow: "hidden", background: "#0369A1", width: u * 8 + 9 }}>{Array.from({ length: 64 }, (_, i) => { const s = shots[i] || "."; const ship = ships.has(i); const can = onCell && s === "." && !disabled; return <button key={i} type="button" data-testid={onCell ? `sea-${i}` : undefined} disabled={!can} onClick={() => can && onCell(i)} aria-label={`Square ${"ABCDEFGH"[i % 8]}${Math.floor(i / 8) + 1}`} style={{ width: u, height: u, padding: 0, border: "none", background: s === "s" ? "#7F1D1D" : ship ? "#64748B" : "#E0F2FE", display: "flex", alignItems: "center", justifyContent: "center", cursor: can ? "pointer" : "default" }}>{s === "x" || s === "s" ? <span style={{ fontSize: u * 0.55, lineHeight: 1 }}>🔥</span> : s === "o" ? <span style={{ width: u * 0.24, height: u * 0.24, borderRadius: "50%", background: "#0284C7", opacity: 0.6 }} /> : null}</button>; })}</div></div>;
}
function HellooBattleCard({ m, person }) {
  const g = m.game || {};
  const seat = hellooSeat(m);
  const first = hellooFirstName(person);
  const state = hellooPartyState(m);
  const left = g.left || [5, 5];
  const line = { setup: ["Place your ships", "#059669"], "waiting-ready": [`Waiting for ${first}'s ships`, T.inkFaint], "your-turn": ["Your shot", "#059669"], "their-turn": [`${first}'s shot`, T.inkFaint], won: ["You won 🎉", "#059669"], lost: [`${first} won`, T.inkSoft], watching: ["Battleship", T.inkFaint], starting: ["Sending…", T.inkFaint] }[state] || ["Battleship", T.inkFaint];
  const top = <button type="button" onClick={m.onPlay} disabled={!m.onPlay} aria-label="Open the battle" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 12, border: "none", background: "linear-gradient(135deg,#E0F2FE,#BAE6FD)", cursor: m.onPlay ? "pointer" : "default", textAlign: "left" }}><HellooGameArt kind="battle" size={46} /><span style={{ fontSize: 12.5, fontWeight: 800, color: "#075985", lineHeight: 1.5 }}><span style={{ display: "block" }}>{first}: {seat < 0 ? "-" : left[1 - seat]} ships left</span><span style={{ display: "block" }}>You: {seat < 0 ? "-" : left[seat]} ships left</span></span></button>;
  const over = state === "won" || state === "lost";
  return hellooCardShell("game-card-battle", state, top, "Battleship", line[0], line[1], over ? hellooCardButton("Again", true, m.onAgain, "game-card-again") : hellooCardButton(state === "your-turn" || state === "setup" ? "Play" : "View", state === "your-turn" || state === "setup", m.onPlay, "game-card-play"));
}
function HellooBattleSheet({ m, mine, person, onAct, onClose, onAgain, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const seat = hellooSeat(m);
  const state = hellooPartyState(m);
  const first = hellooFirstName(person);
  const [draft, setDraft] = useStateH53(null);
  const placing = state === "setup";
  useEffectH52(() => { if (placing && !draft) setDraft(hellooRandomFleet()); }, [placing]);
  const { w, h } = hellooViewport();
  const big = Math.max(168, Math.min(296, w - 48, h - (placing ? 300 : 436)));
  const small = Math.round(big * 0.48);
  const last = g.last && g.last.kind === "fire" ? g.last : null;
  const sayFire = last && last.seat === seat ? (last.sunk ? "You sank a ship! 🔥 Fire again" : last.hit ? "Hit! 🔥 Fire again" : "") : "";
  const say = placing ? "Shuffle until you like it, then Ready" : state === "waiting-ready" ? `Waiting for ${first} to place ships` : state === "your-turn" ? sayFire || "Your shot · tap a square" : state === "their-turn" ? (last && last.seat !== seat && last.hit ? `${first} hit you, and fires again` : `${first}'s shot`) : state === "won" ? "You sank them all 🎉" : state === "lost" ? `${first} sank all your ships` : "Battleship";
  const buttons = placing ? hellooBigButton("Ready", draft ? () => onAct({ action: "place", ships: draft }) : null, "battle-ready", busy || !draft) : (state === "won" || state === "lost") && onAgain ? hellooBigButton("New game", onAgain, "battle-again") : null;
  let body;
  if (placing) {
    body = <><div style={{ display: "flex", justifyContent: "center" }}><HellooSea size={big} fleet={draft} label="YOUR SEA · 5 SHIPS" testid="battle-mine-draft" /></div><div style={{ display: "flex", justifyContent: "center", marginTop: 10 }}><button type="button" data-testid="battle-shuffle" onClick={() => setDraft(hellooRandomFleet())} className="v2-tap" style={{ padding: "8px 16px", borderRadius: 999, border: "none", background: T.surfaceAlt, fontSize: 13, fontWeight: 800, color: T.inkSoft, cursor: "pointer", fontFamily: T.fontBody }}>🔀 Shuffle ships</button></div></>;
  } else {
    const theirShots = seat >= 0 ? (g.shots || [])[1 - seat] || "" : "";
    const left = g.left || [5, 5];
    body = <><div style={{ display: "flex", justifyContent: "center" }}><HellooSea size={big} shots={seat >= 0 ? (g.shots || [])[seat] : ""} onCell={state === "your-turn" ? (cell) => onAct({ action: "fire", cell }) : null} disabled={busy} label={`${first.toUpperCase()}'S SEA${state === "your-turn" ? " · TAP TO FIRE" : ""}`} testid="battle-theirs" /></div><div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 14, marginTop: 10 }}><HellooSea size={small} shots={theirShots} fleet={mine && mine.fleet} label="YOUR SEA" testid="battle-mine" /><div style={{ fontSize: 12, fontWeight: 800, color: T.inkSoft, lineHeight: 1.7 }}><div>{first}'s ships</div><div>{Array.from({ length: 5 }, (_, k) => <span key={k} style={{ opacity: k < (seat >= 0 ? left[1 - seat] : 5) ? 1 : 0.25 }}>🚢</span>)}</div><div style={{ color: T.inkFaint }}>Yours: {seat >= 0 ? left[seat] : 5} afloat</div></div></div></>;
  }
  return <HellooBoardFrame testid="battle-sheet" label="Battleship" title="Battleship" sub={`you vs ${first}`} state={state} say={busy ? "Sending…" : say} sayColor={state === "your-turn" || state === "won" || placing ? "#059669" : T.inkSoft} error={error} onClose={onClose} buttons={buttons}>{body}</HellooBoardFrame>;
}

// ── Draw & Guess ─────────────────────────────────────────────────────────
var HELLOO_DRAW_COLORS = ["#1F1535", "#DB2777", "#2563EB", "#16A34A", "#F59E0B", "#7C3AED"];
function hellooStrokePath(p, sx, sy) { let d = ""; for (let k = 0; k + 1 < p.length; k += 2) d += `${k ? "L" : "M"}${(p[k] * sx).toFixed(1)} ${(p[k + 1] * sy).toFixed(1)}`; return p.length === 2 ? d + `l0.1 0` : d; }
function HellooDrawCanvas({ strokes = [], pending = [], width, height, onDraw, color, size }) {
  const ref = useRefH53(null);
  const cur = useRefH53(null);
  const sx = width / 1000, sy = height / 1000;
  const pt = (e) => { const r = ref.current.getBoundingClientRect(); return [Math.round(((e.clientX - r.left) / r.width) * 1000), Math.round(((e.clientY - r.top) / r.height) * 1000)]; };
  const down = (e) => { if (!onDraw) return; e.preventDefault(); try { ref.current.setPointerCapture(e.pointerId); } catch (x) {} cur.current = { id: e.pointerId }; onDraw("start", pt(e)); };
  const move = (e) => { if (!onDraw || !cur.current || cur.current.id !== e.pointerId) return; e.preventDefault(); onDraw("move", pt(e)); };
  const up = (e) => { if (!onDraw || !cur.current) return; cur.current = null; onDraw("end"); };
  const all = strokes.concat(pending);
  return <svg ref={ref} data-testid="draw-canvas" width={width} height={height} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} style={{ display: "block", borderRadius: 16, background: "#fff", boxShadow: T.shadowCard, touchAction: onDraw ? "none" : "auto", cursor: onDraw ? "crosshair" : "default" }}>{all.map((s, i) => <path key={i} d={hellooStrokePath(s.p || [], sx, sy)} stroke={s.c || "#1F1535"} strokeWidth={(s.w || 6) * Math.max(0.7, width / 340)} fill="none" strokeLinecap="round" strokeLinejoin="round" />)}</svg>;
}
function HellooDrawCard({ m }) {
  const g = m.game || {};
  if (g.status === "over") {
    const top = <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, background: "linear-gradient(135deg,#FCE7F3,#EDE9FE)" }}><HellooGameArt kind="draw" size={46} /><div style={{ minWidth: 0 }}><div style={{ fontSize: 11.5, fontWeight: 800, color: "#9D174D" }}>Draw & Guess · {g.rounds} rounds</div><div style={{ fontSize: 14, fontWeight: 900, color: T.ink, lineHeight: 1.3 }}>{(g.seats || []).map((_, s) => `${hellooSeatName(m, s)} ${(g.scores || [])[s] || 0}`).join(" · ")}</div></div></div>;
    return hellooPartyCard(m, "draw", "Draw & Guess", top, "");
  }
  return hellooPartyCard(m, "draw", "Draw & Guess", null, "Your turn to draw");
}
function HellooDrawSheet({ m, mine, onAct, onDraw, onClose, onAgain, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const seat = hellooSeat(m);
  const state = hellooPartyState(m);
  const drawer = g.status === "playing" && g.turnSeat === seat;
  const [now, setNow] = useStateH53(Date.now());
  const [color, setColor] = useStateH53(HELLOO_DRAW_COLORS[0]);
  const [pending, setPending] = useStateH53([]);
  const [text, setText] = useStateH53("");
  const queue = useRefH53([]);
  const live = useRefH53(null);
  const nextSent = useRefH53(-1);
  useEffectH52(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);
  useEffectH52(() => { setPending([]); queue.current = []; live.current = null; }, [g.round, g.status]);
  // What has reached the server comes back in g.strokes: keep only the rest.
  useEffectH52(() => { setPending((p) => p.filter((s) => !s.sent)); }, [(g.strokes || []).length]);
  const left = Math.max(0, Math.ceil(((g.roundEnds || 0) - now) / 1000));
  const roundOver = g.status === "playing" && (left === 0 || (g.guessed || []).length >= (g.seats || []).length - 1);
  // The drawer's phone moves to the next round when the time is up.
  useEffectH52(() => { if (roundOver && drawer && nextSent.current !== g.round) { nextSent.current = g.round; setTimeout(() => onAct({ action: "next" }), 1500); } }, [roundOver, drawer, g.round]);
  // Strokes go out in pieces about four times a second, one after another
  // so a line's pieces arrive in order.
  const chain = useRefH53(Promise.resolve());
  const flushLive = () => {
    const L = live.current;
    if (!L || L.p.length <= L.sent) return;
    queue.current.push(L.sent === 0 ? { c: L.c, w: L.w, p: L.p.length >= 4 ? L.p.slice() : L.p.concat(L.p) } : { more: true, p: L.p.slice(L.sent) });
    L.sent = L.p.length;
  };
  useEffectH52(() => {
    if (!drawer) return undefined;
    const t = setInterval(() => {
      flushLive();
      const q = queue.current; if (!q.length) return;
      queue.current = [];
      for (const piece of q) chain.current = chain.current.then(() => onDraw(piece)).catch(() => {});
    }, 250);
    return () => clearInterval(t);
  }, [drawer, g.round]);
  const draw = (kind, p) => {
    if (!drawer || roundOver) return;
    if (kind === "start") {
      flushLive();
      live.current = { c: color, w: 6, p: p.slice(), sent: 0 };
      setPending((s) => s.map((x) => (x.live ? Object.assign({}, x, { live: false, sent: true }) : x)).concat([{ c: color, w: 6, p: p.slice(), live: true }]));
    } else if (kind === "move" && live.current) {
      live.current.p.push(p[0], p[1]);
      const pts = live.current.p.slice();
      setPending((s) => s.map((x) => (x.live ? Object.assign({}, x, { p: pts }) : x)));
    } else if (kind === "end") {
      flushLive();
      live.current = null;
      setPending((s) => s.map((x) => (x.live ? Object.assign({}, x, { live: false, sent: true }) : x)));
    }
  };
  const { w, h } = hellooViewport();
  const cw = Math.max(240, Math.min(360, w - 32)), ch = Math.round(Math.max(170, Math.min(cw * 0.85, h - (drawer ? 360 : 420))));
  const word = mine && mine.word;
  const say = g.status !== "playing" ? (state === "won" ? "You won 🎉" : state === "lost" ? `${hellooSeatName(m, Number(g.winner))} won` : state === "draw" ? "A tie at the top" : hellooLobbySay(m, state))
    : roundOver ? "Round over · next one coming" : drawer ? "Draw it! The others are guessing" : (g.guessed || []).includes(seat) ? "You got it! 🎉 Waiting for the others" : `${hellooSeatName(m, g.turnSeat)} is drawing… type your guess`;
  const guessNow = () => { const t = text.trim(); if (!t) return; onAct({ action: "guess", text: t }); setText(""); };
  const buttons = hellooLobbyButtons(state, onAct, busy) || ((state === "won" || state === "lost" || state === "draw") && onAgain ? hellooBigButton("New game", onAgain, "draw-again") : roundOver && !drawer ? hellooBigButton("Next round", () => onAct({ action: "next" }), "draw-next", busy) : null);
  let body;
  if (g.status === "playing") {
    body = <><div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6, gap: 8 }}><span style={{ fontSize: 12, fontWeight: 800, color: T.inkSoft }}>Round {Number(g.round) + 1} of {g.rounds}</span>{drawer && word ? <span data-testid="draw-word" style={{ fontSize: 15, fontWeight: 900, color: "#DB2777", textTransform: "uppercase", letterSpacing: 1 }}>Draw: {word}</span> : <span data-testid="draw-hint" style={{ fontSize: 16, fontWeight: 900, color: T.ink, letterSpacing: 3 }}>{roundOver && g.lastWord ? "" : (g.hint || "").split("").join(" ")}</span>}<span style={{ fontSize: 13, fontWeight: 900, color: left <= 10 ? T.negative : T.ink, fontVariantNumeric: "tabular-nums" }}>⏱ {left}s</span></div><div style={{ display: "flex", justifyContent: "center" }}><HellooDrawCanvas strokes={g.strokes || []} pending={drawer ? pending : []} width={cw} height={ch} onDraw={drawer && !roundOver ? draw : null} color={color} /></div>{drawer ? <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 10 }}>{HELLOO_DRAW_COLORS.map((c) => <button key={c} type="button" aria-label="Colour" onClick={() => setColor(c)} style={{ width: 30, height: 30, borderRadius: "50%", border: c === color ? "3px solid #fff" : "none", boxShadow: c === color ? `0 0 0 2px ${c}` : "none", background: c, cursor: "pointer", padding: 0 }} />)}<button type="button" data-testid="draw-clear" onClick={() => { setPending([]); queue.current = []; onAct({ action: "clear" }); }} className="v2-tap" style={{ marginLeft: 6, padding: "6px 12px", borderRadius: 999, border: "none", background: T.surfaceAlt, fontSize: 12.5, fontWeight: 800, color: T.inkSoft, cursor: "pointer", fontFamily: T.fontBody }}>Clear</button></div> : <>{(g.guesses || []).length ? <div data-testid="draw-guesses" style={{ display: "flex", flexWrap: "wrap", gap: 5, justifyContent: "center", marginTop: 8 }}>{(g.guesses || []).slice(-6).map((q, i) => <span key={i} style={{ padding: "3px 9px", borderRadius: 99, background: q.ok ? "#DCFCE7" : T.surfaceAlt, fontSize: 11.5, fontWeight: 700, color: q.ok ? "#166534" : T.inkSoft, textDecoration: q.ok ? "none" : "line-through" }}>{q.ok ? `${hellooSeatName(m, q.seat)} got it ✓` : q.text}</span>)}</div> : null}{!(g.guessed || []).includes(seat) && !roundOver && seat >= 0 ? <form onSubmit={(e) => { e.preventDefault(); guessNow(); }} style={{ display: "flex", gap: 8, marginTop: 10 }}><input data-testid="draw-input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your guess" maxLength={24} autoComplete="off" style={{ flex: 1, minWidth: 0, minHeight: 44, borderRadius: 999, border: "1.5px solid #7C3AED", padding: "0 16px", fontSize: 15, fontWeight: 700, color: T.ink, background: T.surface, fontFamily: T.fontBody, outline: "none" }} /><button type="submit" data-testid="draw-guess" disabled={busy || !text.trim()} style={{ minWidth: 76, borderRadius: 999, border: "none", background: T.gradButton, color: "#fff", fontSize: 14, fontWeight: 800, fontFamily: T.fontBody, cursor: "pointer" }}>Guess</button></form> : null}</>}{roundOver && g.lastWord === "" ? null : null}</>;
  } else {
    body = <>{g.lastWord ? <div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: T.inkSoft, marginBottom: 8 }}>The last word was <b style={{ textTransform: "uppercase" }}>{g.lastWord}</b></div> : null}<div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: T.inkFaint, marginBottom: 10 }}>{g.status === "waiting" ? "Everyone takes turns to draw; the rest guess. Two turns each." : "Final scores"}</div></>;
  }
  return <HellooBoardFrame testid="draw-sheet" label="Draw & Guess" title="Draw & Guess" sub={`${(g.seats || []).length} playing`} state={g.status === "playing" ? (drawer ? "drawing" : (g.guessed || []).includes(seat) ? "got-it" : "guessing") : state} say={busy && g.status !== "playing" ? "Sending…" : say} sayColor={drawer || state === "won" ? "#059669" : T.inkSoft} error={error} onClose={onClose} buttons={buttons}>{body}<div style={{ marginTop: 10 }}>{hellooSeatChips(m, (s) => (g.status === "waiting" ? null : <b style={{ color: HELLOO_SEAT_FILL[s % 8] }}>{(g.scores || [])[s] || 0}</b>))}</div></HellooBoardFrame>;
}

// ── Sudoku (alone, daily) ────────────────────────────────────────────────
var HELLOO_SUDOKU_LEVELS = [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]];
function HellooSudokuScreen({ onClose, onShare }) {
  useHellooBackLayer(true, onClose);
  const [level, setLevel] = useStateH53("easy");
  const [s, setS] = useStateH53(null);
  const [sel, setSel] = useStateH53(-1);
  const [notesOn, setNotesOn] = useStateH53(false);
  const [notes, setNotes] = useStateH53({});
  const [flash, setFlash] = useStateH53(null);
  const [err, setErr] = useStateH53("");
  const [busy, setBusy] = useStateH53(false);
  const [tick, setTick] = useStateH53(0);
  const [shared, setShared] = useStateH53(false);
  useEffectH52(() => {
    let live = true;
    setS(null); setSel(-1); setNotes({}); setErr(""); setShared(false);
    hellooApi.sudoku(hellooWordTz(), level).then((r) => { if (live) { setS(r.sudoku); setTick(0); } }).catch((e) => { if (live) setErr((e && e.body && e.body.message) || "Sudoku is not loading right now."); });
    return () => { live = false; };
  }, [level]);
  useEffectH52(() => { if (!s || s.done) return undefined; const t = setInterval(() => setTick((n) => n + 1), 1000); return () => clearInterval(t); }, [s && s.done, s && s.day, level]);
  const filled = (s && s.filled) || "";
  const givens = (s && s.givens) || "";
  const place = async (d) => {
    if (!s || s.done || busy || sel < 0 || filled[sel] !== "0") return;
    if (notesOn) { setNotes((n) => { const cur = new Set(n[sel] || []); cur.has(d) ? cur.delete(d) : cur.add(d); return Object.assign({}, n, { [sel]: [...cur].sort() }); }); return; }
    setBusy(true); setErr("");
    try {
      const r = await hellooApi.sudokuMove({ tz: hellooWordTz(), level, cell: sel, value: d });
      setS(r.sudoku); setTick(0);
      if (!r.sudoku.right) { setFlash({ cell: sel, d }); setTimeout(() => setFlash(null), 900); }
      else setNotes((n) => { const c = Object.assign({}, n); delete c[sel]; return c; });
    } catch (e) { setErr((e && e.body && e.body.message) || "That did not go through."); }
    setBusy(false);
  };
  const hint = async () => {
    if (!s || s.done || busy) return;
    setBusy(true); setErr("");
    try { const r = await hellooApi.sudokuMove({ tz: hellooWordTz(), level, hint: true, cell: sel }); setS(r.sudoku); setTick(0); setSel(r.sudoku.cell); }
    catch (e) { setErr((e && e.body && e.body.message) || "No hint right now."); }
    setBusy(false);
  };
  const { w, h } = hellooViewport();
  const cell = Math.floor(Math.max(28, Math.min(42, (w - 26) / 9, (h - 340) / 9)));
  const selVal = sel >= 0 ? filled[sel] : "0";
  const box = (i) => Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);
  const leftOf = (d) => 9 - [...filled].filter((c) => c === String(d)).length;
  const seconds = s ? s.seconds + (s.done ? 0 : tick) : 0;
  const grid = s ? Array.from({ length: 81 }, (_, i) => {
    const r = Math.floor(i / 9), c = i % 9;
    const v = s.done && !s.won && filled[i] === "0" ? s.solution[i] : filled[i];
    const given = givens[i] !== "0";
    const near = sel >= 0 && (Math.floor(sel / 9) === r || sel % 9 === c || box(sel) === box(i));
    const same = v !== "0" && v === selVal;
    const bad = flash && flash.cell === i;
    const reveal = s.done && !s.won && filled[i] === "0";
    return <button key={i} type="button" data-testid={`su-${i}`} onClick={() => setSel(i)} style={{ width: cell, height: cell, padding: 0, border: "none", borderRight: c === 8 ? "none" : `${c % 3 === 2 ? 2 : 1}px solid ${c % 3 === 2 ? "#1F1535" : "#D6D3E6"}`, borderBottom: r === 8 ? "none" : `${r % 3 === 2 ? 2 : 1}px solid ${r % 3 === 2 ? "#1F1535" : "#D6D3E6"}`, background: i === sel ? "#C4B5FD" : bad ? "#FECACA" : same ? "#DDD6FE" : near ? "#F3F0FF" : "#fff", fontSize: cell * 0.52, fontWeight: given ? 800 : 700, color: bad ? T.negative : reveal ? "#DC2626" : given ? "#1F1535" : "#6D28D9", fontFamily: T.fontDisplay, boxSizing: "border-box", cursor: "pointer" }}>{bad ? flash.d : v !== "0" ? v : (notes[i] || []).length ? <span style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", fontSize: cell * 0.24, color: T.inkFaint, fontWeight: 700, lineHeight: 1.05 }}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <span key={n}>{(notes[i] || []).includes(n) ? n : ""}</span>)}</span> : ""}</button>;
  }) : null;
  const tool = (icon, label, on, onClick, testid, off = false) => <button type="button" data-testid={testid} onClick={onClick} disabled={off} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 2, fontSize: 11, fontWeight: 800, color: on ? "#7C3AED" : T.inkSoft, background: "none", border: "none", cursor: off ? "default" : "pointer", opacity: off ? 0.4 : 1, fontFamily: T.fontBody }}><span style={{ width: 38, height: 38, borderRadius: "50%", background: on ? "#EDE9FE" : T.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>{icon}</span>{label}</button>;
  return <div role="dialog" aria-modal="true" aria-label="Sudoku" data-testid="sudoku-screen" data-state={!s ? "loading" : s.done ? (s.won ? "won" : "lost") : "playing"} style={{ position: "absolute", inset: 0, zIndex: 80, background: T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody, overflow: "hidden" }}><div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(10px + env(safe-area-inset-top, 0px)) 12px 4px" }}><button type="button" data-testid="sudoku-close" onClick={onClose} aria-label="Back to chat" className="v2-tap" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: T.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><HlGameX size={18} color={T.ink} /></button><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 17, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay }}>Sudoku</span><span style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: T.inkFaint }}>{s ? `${hellooWordDayText(s.day)} · ${s.mistakes} of ${s.maxMistakes} mistakes · hints ${s.maxHints - s.hints}` : "Loading…"}</span></span><span data-testid="sudoku-time" style={{ fontSize: 15, fontWeight: 900, color: T.ink, fontVariantNumeric: "tabular-nums" }}>{hellooMmss(seconds)}</span></div><div style={{ display: "flex", gap: 6, justifyContent: "center", margin: "2px 0 6px" }}>{HELLOO_SUDOKU_LEVELS.map(([k, l]) => <button key={k} type="button" data-testid={`sudoku-level-${k}`} onClick={() => setLevel(k)} className="v2-tap" style={{ padding: "5px 12px", borderRadius: 999, border: "none", fontSize: 12, fontWeight: 800, background: k === level ? T.gradButton : T.surfaceAlt, color: k === level ? "#fff" : T.inkSoft, cursor: "pointer", fontFamily: T.fontBody }}>{l}</button>)}</div><div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{grid ? <div data-testid="sudoku-grid" style={{ display: "grid", gridTemplateColumns: `repeat(9, ${cell}px)`, border: "2.5px solid #1F1535", borderRadius: 8, overflow: "hidden", background: "#fff" }}>{grid}</div> : <span style={{ fontSize: 13, fontWeight: 700, color: T.inkFaint }}>{err || "Loading…"}</span>}</div><div role={err ? "alert" : undefined} data-testid="sudoku-say" style={{ minHeight: 20, textAlign: "center", fontSize: 13, fontWeight: 800, color: err ? T.negative : s && s.done ? (s.won ? "#059669" : T.inkSoft) : T.inkSoft, padding: "2px 16px" }}>{err || (s && s.done ? (s.won ? `Solved in ${hellooMmss(s.seconds)} 🎉` : "Three mistakes: the answer is in red") : flash ? "Not that one" : "")}</div>{s && s.done ? <div style={{ display: "flex", gap: 10, padding: "10px 16px calc(14px + env(safe-area-inset-bottom, 0px))" }}><button type="button" onClick={onClose} className="v2-tap" style={{ flex: 1, minHeight: 48, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, color: T.inkSoft, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Back to chat</button>{onShare ? hellooBigButton(shared ? "Sent" : "Send to chat", shared ? null : () => { setShared(true); onShare(s); }, "sudoku-share", shared) : null}</div> : <><div style={{ display: "flex", justifyContent: "center", gap: 26, margin: "4px 0" }}>{tool("⌫", "Erase", false, () => setNotes((n) => { const c = Object.assign({}, n); delete c[sel]; return c; }), "sudoku-erase")}{tool("✎", notesOn ? "Notes on" : "Notes", notesOn, () => setNotesOn((v) => !v), "sudoku-notes")}{tool("💡", `Hint · ${s ? s.maxHints - s.hints : 0}`, false, hint, "sudoku-hint", !s || s.hints >= s.maxHints || busy)}</div><div data-testid="sudoku-pad" style={{ display: "grid", gridTemplateColumns: "repeat(9, 1fr)", gap: 4, padding: "6px 8px calc(12px + env(safe-area-inset-bottom, 0px))" }}>{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <button key={d} type="button" data-testid={`sudoku-key-${d}`} disabled={!s || leftOf(d) === 0} onClick={() => place(d)} className="v2-tap" style={{ height: Math.max(44, Math.min(56, h * 0.075)), borderRadius: 10, border: "none", background: T.surfaceAlt, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", opacity: s && leftOf(d) ? 1 : 0.3, fontFamily: T.fontDisplay, cursor: "pointer", padding: 0 }}><span style={{ fontSize: 21, fontWeight: 900, color: "#6D28D9", lineHeight: 1 }}>{d}</span><span style={{ fontSize: 9.5, fontWeight: 800, color: T.inkFaint }}>{s ? leftOf(d) || "✓" : ""}</span></button>)}</div></>}</div>;
}
function HellooSudokuCard({ m }) {
  const g = m.game || {};
  const mineCard = m.from === "me";
  const lv = { easy: "Easy", medium: "Medium", hard: "Hard" }[g.level] || "";
  const top = <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, background: "linear-gradient(135deg,#EDE9FE,#E0F2FE)" }}><HellooGameArt kind="sudoku" size={46} /><div><div style={{ fontSize: 11.5, fontWeight: 800, color: "#5B21B6" }}>Sudoku · {lv}</div><div style={{ fontSize: 22, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay, lineHeight: 1.1 }}>{g.won ? hellooMmss(g.seconds) : "Not solved"}</div><div style={{ fontSize: 11, fontWeight: 700, color: T.inkFaint }}>{hellooWordDayText(g.day)} · {g.hints ? `${g.hints} hint${g.hints > 1 ? "s" : ""}` : "no hints"}</div></div></div>;
  return hellooCardShell("game-card-sudoku", g.won ? "won" : "lost", top, g.won ? (mineCard ? "You solved it" : "Solved it") : "Not today", mineCard ? "Your result" : g.won ? `Can you beat ${hellooMmss(g.seconds)}?` : "Try today's", T.inkSoft, hellooCardButton(mineCard ? "Open" : "Play", !mineCard, m.onPlay, "game-card-sudoku-play"));
}

// ── Emoji movie (alone, daily) ───────────────────────────────────────────
function HellooEmojiScreen({ onClose, onShare }) {
  useHellooBackLayer(true, onClose);
  const [e, setE] = useStateH53(null);
  const [picked, setPicked] = useStateH53(null);
  const [err, setErr] = useStateH53("");
  const [now, setNow] = useStateH53(Date.now());
  const [shared, setShared] = useStateH53(false);
  const shownAt = useRefH53(Date.now());
  useEffectH52(() => {
    let live = true;
    hellooApi.emoji(hellooWordTz()).then((r) => { if (live) { setE(r.emoji); shownAt.current = Date.now(); } }).catch((x) => { if (live) setErr((x && x.body && x.body.message) || "Emoji movie is not loading right now."); });
    return () => { live = false; };
  }, []);
  useEffectH52(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t); }, []);
  const pick = async (option) => {
    if (!e || e.done || picked) return;
    setPicked({ option, answer: null });
    try {
      const r = await hellooApi.emojiAnswer(hellooWordTz(), e.index, option);
      setPicked({ option, answer: r.emoji.answer, right: r.emoji.right });
      setTimeout(() => { setE(r.emoji); setPicked(null); shownAt.current = Date.now(); }, 1300);
    } catch (x) { setPicked(null); setErr((x && x.body && x.body.message) || "That did not go through."); }
  };
  const left = e && !e.done ? Math.max(0, Math.ceil(e.limit - (now - shownAt.current) / 1000)) : 0;
  useEffectH52(() => { if (e && !e.done && left === 0 && !picked) pick(""); }, [left === 0]);
  const q = e && e.question;
  const rows = e ? e.results.map((ok) => (ok ? "🟩" : "🟥")).join("") : "";
  return <div role="dialog" aria-modal="true" aria-label="Emoji movie" data-testid="emoji-screen" data-state={!e ? "loading" : e.done ? "done" : "playing"} style={{ position: "absolute", inset: 0, zIndex: 80, background: T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody, overflow: "hidden" }}><div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(10px + env(safe-area-inset-top, 0px)) 12px 4px" }}><button type="button" data-testid="emoji-close" onClick={onClose} aria-label="Back to chat" className="v2-tap" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: T.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><HlGameX size={18} color={T.ink} /></button><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 17, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay }}>Emoji movie</span><span style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: T.inkFaint }}>{e ? `${hellooWordDayText(e.day)} · ${e.done ? "done" : `film ${e.index + 1} of ${e.total}`}` : "Loading…"}</span></span>{e && !e.done ? <span data-testid="emoji-timer" style={{ fontSize: 15, fontWeight: 900, color: left <= 5 ? T.negative : "#B45309", fontVariantNumeric: "tabular-nums" }}>⏱ {left}s</span> : null}</div><div style={{ display: "flex", gap: 8, justifyContent: "center", margin: "6px 0 4px" }}>{Array.from({ length: (e && e.total) || 5 }, (_, i) => { const r = e ? e.results[i] : undefined; const cur = e && !e.done && i === e.index; return <span key={i} style={{ width: 28, height: 28, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12.5, fontWeight: 900, background: r === true ? "#16A34A" : r === false ? "#DC2626" : cur ? T.gradButton : T.surfaceAlt, color: r !== undefined || cur ? "#fff" : T.inkFaint }}>{r === true ? "✓" : r === false ? "✕" : i + 1}</span>; })}</div>{e && e.done ? <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "10px 16px" }}><div style={{ textAlign: "center", fontSize: 40, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay }} data-testid="emoji-score">{e.score}/{e.total}</div><div style={{ textAlign: "center", fontSize: 26, letterSpacing: 3 }}>{rows}</div><div style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 6 }}>{e.answers.map((a, i) => <div key={i} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", borderRadius: 12, background: T.surface, border: `1px solid ${T.line}`, fontSize: 13.5, fontWeight: 800, color: T.ink }}><span>{e.results[i] ? "✅" : "❌"}</span>{a}</div>)}</div></div> : <div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", padding: "0 16px" }}>{q ? <div data-testid="emoji-clue" style={{ borderRadius: 24, padding: "22px 10px", background: "linear-gradient(135deg,#1F1535,#4C1D95)", textAlign: "center", boxShadow: T.shadowCard }}><div style={{ fontSize: "clamp(34px, 11vw, 48px)", letterSpacing: 4, lineHeight: 1.2 }}>{q.clue}</div><div style={{ marginTop: 8, fontSize: 12, fontWeight: 800, color: "#C4B5FD" }}>Which film is this?</div></div> : <div style={{ textAlign: "center", fontSize: 13, fontWeight: 700, color: err ? T.negative : T.inkFaint }}>{err || "Loading…"}</div>}</div>}{e && e.done ? <div style={{ display: "flex", gap: 10, padding: "10px 16px calc(14px + env(safe-area-inset-bottom, 0px))" }}><button type="button" onClick={onClose} className="v2-tap" style={{ flex: 1, minHeight: 48, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, color: T.inkSoft, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Back to chat</button>{onShare ? hellooBigButton(shared ? "Sent" : "Send to chat", shared ? null : () => { setShared(true); onShare(e); }, "emoji-share", shared) : null}</div> : <div style={{ display: "flex", flexDirection: "column", gap: 8, padding: "12px 16px calc(14px + env(safe-area-inset-bottom, 0px))" }}>{(q ? q.options : []).map((o, i) => { const isPick = picked && picked.option === o; const isAns = picked && picked.answer === o; const bg = isAns ? "#DCFCE7" : isPick && picked.answer ? "#FEE2E2" : isPick ? "#EDE9FE" : T.surface; const bd = isAns ? "2px solid #16A34A" : isPick && picked.answer ? "2px solid #DC2626" : isPick ? "2px solid #7C3AED" : `1px solid ${T.line}`; return <button key={o} type="button" data-testid={`emoji-option-${i}`} disabled={Boolean(picked)} onClick={() => pick(o)} className="v2-tap" style={{ minHeight: 48, borderRadius: 16, border: bd, background: bg, color: T.ink, fontSize: 15, fontWeight: 800, textAlign: "left", padding: "0 16px", fontFamily: T.fontBody, cursor: picked ? "default" : "pointer" }}>{o}</button>; })}<div style={{ textAlign: "center", fontSize: 11.5, fontWeight: 700, color: T.inkFaint }}>{picked && picked.answer ? (picked.right ? "Right! 🎉" : `It was ${picked.answer}`) : "Five films a day · 30 seconds each"}</div></div>}</div>;
}
function HellooEmojiCard({ m }) {
  const g = m.game || {};
  const mineCard = m.from === "me";
  const row = String((g.rows || [])[0] || "");
  const top = <div style={{ padding: 12, background: "linear-gradient(135deg,#1F1535,#4C1D95)", color: "#fff" }}><div style={{ fontSize: 11.5, fontWeight: 800, color: "#C4B5FD" }}>EMOJI MOVIE · {hellooWordDayText(g.day).toUpperCase()}</div><div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", marginTop: 4, gap: 8 }}><span style={{ fontSize: 20, letterSpacing: 2 }}>{row.split("").map((c) => (c === "g" ? "🟩" : "🟥")).join("")}</span><span style={{ fontSize: 22, fontWeight: 900 }}>{g.tries || 0}/5</span></div></div>;
  return hellooCardShell("game-card-emoji", "done", top, mineCard ? `You got ${g.tries || 0} of 5` : `Got ${g.tries || 0} of 5`, mineCard ? "Your result" : "Can you beat it?", T.inkSoft, hellooCardButton(mineCard ? "Open" : "Play", !mineCard, m.onPlay, "game-card-emoji-play"));
}
