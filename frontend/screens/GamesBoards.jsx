// src/screens/GamesBoards.jsx
//
// More games in a chat (11 Dec 2026): Connect Four, Ludo and Word of the day.
// As with tic-tac-toe, the server (GLOOBAL lib/hellooGames.js, lib/hellooWord.js)
// owns every rule: it drops the discs, rolls Ludo's dice, checks each guess.
// The phone only draws what the server sends and asks for a move.
//
// Just for fun: no money, no bets, no prizes — ever.
import { useState as useStateH52, useEffect as useEffectH51, useRef as useRefH52 } from "react";

var HELLOO_LUDO_COLORS = ["red", "green", "yellow", "blue"];
var HELLOO_LUDO_NAMES = { red: "Red", green: "Green", yellow: "Yellow", blue: "Blue" };
var HELLOO_LUDO_FILL = { red: "#EF4444", green: "#22C55E", yellow: "#EAB308", blue: "#3B82F6" };
var HELLOO_LUDO_SOFT = { red: "#FEE2E2", green: "#DCFCE7", yellow: "#FEF9C3", blue: "#DBEAFE" };
var HELLOO_C4_FILL = { x: "#EF4444", o: "#FACC15" };

// ── Shared ───────────────────────────────────────────────────────────────
function hellooFirstName(person, fallback = "Them") { return person && person.name ? String(person.name).split(" ")[0] : fallback; }
function hellooViewport() {
  const w = typeof window !== "undefined" ? window.innerWidth : 360;
  const h = typeof window !== "undefined" ? window.innerHeight : 640;
  return { w, h };
}
// The sheet every board opens in: slides up over the chat, scrolls when a
// short phone cannot fit it, and Back closes it.
function HellooBoardFrame({ testid, label, title, sub, state, children, say, sayColor, error, buttons, onClose }) {
  useHellooBackLayer(true, onClose);
  return <div role="dialog" aria-modal="true" aria-label={label || title} data-testid={testid} data-state={state} style={{ position: "absolute", inset: 0, zIndex: 70, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}><div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(15,12,35,0.35)" }} /><div style={{ position: "relative", maxHeight: "100%", overflowY: "auto", overscrollBehavior: "contain", background: T.bg, borderRadius: "26px 26px 0 0", padding: "10px 16px calc(16px + env(safe-area-inset-bottom, 0px))", boxShadow: "0 -12px 40px rgba(15,12,35,0.25)", boxSizing: "border-box" }}><div style={{ width: 40, height: 4, borderRadius: 99, background: T.line, margin: "0 auto 10px" }} /><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}><span style={{ fontSize: 17, fontWeight: 800, color: T.ink, fontFamily: T.fontDisplay, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{title}</span><span style={{ fontSize: 12, fontWeight: 700, color: T.inkFaint, flexShrink: 0 }}>{sub}</span></div>{children}{say ? <div data-testid={`${testid}-say`} style={{ textAlign: "center", marginTop: 12, fontSize: 15, fontWeight: 800, color: sayColor || T.inkSoft }}>{say}</div> : null}{error ? <div role="alert" data-testid={`${testid}-error`} style={{ textAlign: "center", marginTop: 6, fontSize: 12.5, fontWeight: 700, color: T.negative }}>{error}</div> : null}<div style={{ display: "flex", gap: 10, marginTop: 14 }}><button type="button" onClick={onClose} className="v2-tap" style={{ flex: 1, minHeight: 48, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, color: T.inkSoft, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Back to chat</button>{buttons}</div></div></div>;
}
function hellooBigButton(label, onClick, testid, disabled = false) {
  return <button key={testid} type="button" data-testid={testid} onClick={onClick} disabled={disabled || !onClick} className="v2-tap" style={{ flex: 1, minHeight: 48, borderRadius: 999, border: "none", background: disabled ? T.surfaceAlt : T.gradButton, color: disabled ? T.inkFaint : "#fff", fontSize: 14, fontWeight: 800, cursor: disabled ? "default" : "pointer", fontFamily: T.fontBody }}>{label}</button>;
}
function hellooCardShell(testid, state, top, title, line, lineColor, button) {
  return <div data-testid={testid} data-state={state} style={{ width: 236, maxWidth: "100%", borderRadius: 18, overflow: "hidden", background: T.surface, boxShadow: T.shadowCard, border: `1px solid ${T.line}` }}>{top}<div style={{ padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}><span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 13, fontWeight: 800, color: T.ink }}>{title}</span><span style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: lineColor, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{line}</span></span>{button}</div></div>;
}
function hellooCardButton(label, on, onClick, testid) {
  return <button type="button" data-testid={testid} onClick={onClick} disabled={!onClick} className="v2-tap" style={{ padding: "7px 14px", borderRadius: 999, border: "none", background: on ? T.gradButton : T.surfaceAlt, color: on ? "#fff" : T.inkSoft, fontSize: 12.5, fontWeight: 800, cursor: onClick ? "pointer" : "default", fontFamily: T.fontBody, flexShrink: 0 }}>{label}</button>;
}

// ── Connect Four ─────────────────────────────────────────────────────────
// 7 columns, 6 rows, top row first. Red (x) began it and goes first.
function HellooC4Board({ board = ".".repeat(42), line = [], last = -1, width = 300, onColumn, disabled = false }) {
  const c = width / 7, h = c * 6;
  const full = (col) => board[col] !== ".";
  return <div style={{ position: "relative", width, height: h }}><svg width={width} height={h} viewBox={`0 0 ${width} ${h}`} style={{ position: "absolute", inset: 0 }} aria-hidden="true"><rect width={width} height={h} rx={c * 0.32} fill="#2563EB" />{board.split("").map((ch, i) => { const cx = (i % 7) * c + c / 2, cy = Math.floor(i / 7) * c + c / 2, r = c * 0.36; const win = line && line.includes(i); return <g key={i}><circle cx={cx} cy={cy} r={r} fill={ch === "." ? "#EFF6FF" : HELLOO_C4_FILL[ch]} />{win ? <circle cx={cx} cy={cy} r={r * 0.55} fill="none" stroke="#fff" strokeWidth={Math.max(2, c * 0.07)} /> : i === last ? <circle cx={cx} cy={cy} r={r * 0.18} fill="rgba(255,255,255,0.85)" /> : null}</g>; })}</svg>{onColumn ? <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "repeat(7, 1fr)" }}>{Array.from({ length: 7 }, (_, col) => <button key={col} type="button" data-testid={`c4-col-${col}`} aria-label={full(col) ? `Column ${col + 1}, full` : `Drop in column ${col + 1}`} disabled={disabled || full(col)} onClick={() => onColumn(col)} style={{ border: "none", background: "transparent", cursor: disabled || full(col) ? "default" : "pointer", padding: 0 }} />)}</div> : null}</div>;
}
function HellooC4Card({ m, person }) {
  const g = m.game || {};
  const state = hellooTttMine(m);
  const first = hellooFirstName(person);
  const line = { "your-turn": ["Your turn", "#059669"], "their-turn": [`${first}'s turn`, T.inkFaint], won: ["You won 🎉", "#059669"], lost: [`${first} won`, T.inkSoft], draw: ["A draw", T.inkSoft], starting: ["Sending…", T.inkFaint], over: ["Game over", T.inkSoft] }[state];
  const over = state === "won" || state === "lost" || state === "draw" || state === "over";
  const top = <button type="button" onClick={m.onPlay} disabled={!m.onPlay} aria-label="Open the board" style={{ display: "flex", justifyContent: "center", width: "100%", padding: 10, border: "none", background: "#DBEAFE", cursor: m.onPlay ? "pointer" : "default" }}><HellooC4Board board={g.board} line={g.line} last={g.last} width={154} /></button>;
  return hellooCardShell("game-card-c4", state, top, "Connect Four", line[0], line[1], over ? hellooCardButton("Again", true, m.onAgain, "game-card-again") : hellooCardButton(state === "your-turn" ? "Play" : "View", state === "your-turn", m.onPlay, "game-card-play"));
}
function HellooC4Sheet({ m, person, onMove, onClose, onAgain, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const state = m ? hellooTttMine(m) : "starting";
  const first = hellooFirstName(person);
  const me = m && m.myMark === "o" ? "Yellow" : "Red";
  const say = { "your-turn": `Your turn · you are ${me} · tap a column`, "their-turn": `Waiting for ${first}…`, won: "Four in a row: you won 🎉", lost: `${first} won`, draw: "The board is full: a draw", starting: "Starting…", over: "Game over" }[state];
  const over = state === "won" || state === "lost" || state === "draw" || state === "over";
  const { w, h } = hellooViewport();
  // Wide as the phone allows, but short enough to leave room for the words
  // and buttons on a small phone.
  const width = Math.max(196, Math.min(340, w - 36, ((h - 250) * 7) / 6));
  return <HellooBoardFrame testid="c4-sheet" label="Connect Four" title="Connect Four" sub={`you vs ${first}`} state={state} say={busy ? "Sending your move…" : say} sayColor={state === "your-turn" || state === "won" ? "#059669" : T.inkSoft} error={error} onClose={onClose} buttons={over && onAgain ? hellooBigButton("New game", onAgain, "c4-again") : null}><div style={{ display: "flex", justifyContent: "center" }}><HellooC4Board board={g.board} line={g.line} last={g.last} width={width} onColumn={onMove} disabled={busy || state !== "your-turn"} /></div></HellooBoardFrame>;
}

// ── Ludo ─────────────────────────────────────────────────────────────────
// The 15 x 15 board. The shared track has 52 squares, numbered from Red's
// start and going clockwise; each colour starts 13 further on. A token's
// place (from the server): -1 at home base, 0-50 round the track from its
// own start, 51-55 up its own coloured lane, 56 home.
var HELLOO_LUDO_TRACK = (() => {
  const t = [];
  for (let x = 1; x <= 5; x++) t.push([x, 6]);
  for (let y = 5; y >= 0; y--) t.push([6, y]);
  t.push([7, 0]);
  t.push([8, 0]);
  for (let y = 1; y <= 5; y++) t.push([8, y]);
  for (let x = 9; x <= 14; x++) t.push([x, 6]);
  t.push([14, 7]);
  t.push([14, 8]);
  for (let x = 13; x >= 9; x--) t.push([x, 8]);
  for (let y = 9; y <= 14; y++) t.push([8, y]);
  t.push([7, 14]);
  t.push([6, 14]);
  for (let y = 13; y >= 9; y--) t.push([6, y]);
  for (let x = 5; x >= 0; x--) t.push([x, 8]);
  t.push([0, 7]);
  t.push([0, 6]);
  return t;
})();
var HELLOO_LUDO_START = [0, 13, 26, 39];
var HELLOO_LUDO_SAFE = [0, 8, 13, 21, 26, 34, 39, 47];
var HELLOO_LUDO_LANE = [
  [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
  [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
];
var HELLOO_LUDO_BASE = [[0, 0], [9, 0], [9, 9], [0, 9]];
var HELLOO_LUDO_HOME = [[6.35, 7], [7, 6.35], [7.65, 7], [7, 7.65]];
// Centre of a token, in squares.
function hellooLudoSpot(seat, token, p) {
  if (p < 0) { const [bx, by] = HELLOO_LUDO_BASE[seat]; return [bx + 2 + (token % 2) * 2, by + 2 + Math.floor(token / 2) * 2]; }
  if (p >= 56) { const [hx, hy] = HELLOO_LUDO_HOME[seat]; return [hx + 0.5, hy + 0.5]; }
  if (p >= 51) { const [x, y] = HELLOO_LUDO_LANE[seat][p - 51]; return [x + 0.5, y + 0.5]; }
  const [x, y] = HELLOO_LUDO_TRACK[(HELLOO_LUDO_START[seat] + p) % 52];
  return [x + 0.5, y + 0.5];
}
function hellooLudoCanMove(p, dice) {
  if (p >= 56) return false;
  if (p < 0) return dice === 6;
  return p + dice <= 56;
}
function hellooLudoSeat(m) { return m && typeof m.mySeat === "number" ? m.mySeat : -1; }
function hellooLudoMovable(g, seat) {
  if (!g || g.status !== "playing" || seat < 0 || g.turnSeat !== seat || !g.dice) return [];
  return [0, 1, 2, 3].filter((t) => hellooLudoCanMove(Number((g.tokens || [])[seat * 4 + t]), g.dice));
}
function hellooLudoState(m) {
  const g = (m && m.game) || {};
  const seat = hellooLudoSeat(m);
  if (g.status === "over") return String(g.winner) === String(seat) ? "won" : "lost";
  if (g.status === "waiting") return seat < 0 ? "can-join" : seat === 0 ? ((g.seats || []).length >= 2 ? "can-start" : "waiting") : "waiting";
  if (!g.status) return "starting";
  if (seat < 0) return "watching";
  return g.turnSeat === seat ? (g.dice ? "move" : "roll") : "their-turn";
}
function hellooLudoWho(g, seat, mySeat) { return seat === mySeat ? "You" : HELLOO_LUDO_NAMES[HELLOO_LUDO_COLORS[seat]] || "Someone"; }
function hellooLudoLast(g, mySeat) {
  const l = g && g.last;
  if (!l || typeof l.seat !== "number") return "";
  const who = hellooLudoWho(g, l.seat, mySeat);
  if (l.kind === "join") return `${who === "You" ? "You" : who} joined`;
  if (l.kind === "start") return "Game on";
  if (l.kind === "roll") return `${who} rolled ${l.dice}`;
  if (l.kind === "skip") return `${who} rolled ${l.dice}: no move`;
  if (l.kind === "move") return l.captured ? `${who} cut a token!` : l.to >= 56 ? `${who} got a token home` : `${who} moved ${l.dice}`;
  return "";
}
function HellooLudoDice({ value = 0, size = 44, color = "#7C3AED" }) {
  const pips = { 1: [[2, 2]], 2: [[1, 1], [3, 3]], 3: [[1, 1], [2, 2], [3, 3]], 4: [[1, 1], [3, 1], [1, 3], [3, 3]], 5: [[1, 1], [3, 1], [2, 2], [1, 3], [3, 3]], 6: [[1, 1], [3, 1], [1, 2], [3, 2], [1, 3], [3, 3]] }[value] || [];
  return <svg width={size} height={size} viewBox="0 0 44 44" aria-label={value ? `Dice: ${value}` : "Dice"} role="img"><rect x="2" y="2" width="40" height="40" rx="10" fill="#fff" stroke={color} strokeWidth="2.4" />{pips.map(([x, y], i) => <circle key={i} cx={x * 10 + 2} cy={y * 10 + 2} r="3.6" fill={color} />)}{value ? null : <text x="22" y="28" textAnchor="middle" fontSize="16" fontWeight="900" fill={color}>?</text>}</svg>;
}
function HellooLudoBoard({ g, size = 300, mySeat = -1, movable = [], onToken, disabled = false }) {
  const u = size / 15;
  const seats = (g && g.seats) || [];
  const tokens = (g && g.tokens) || [];
  const cells = [];
  HELLOO_LUDO_TRACK.forEach(([x, y], i) => {
    const startOf = HELLOO_LUDO_START.indexOf(i);
    cells.push(<rect key={`t${i}`} x={x * u} y={y * u} width={u} height={u} fill={startOf >= 0 ? HELLOO_LUDO_FILL[HELLOO_LUDO_COLORS[startOf]] : "#fff"} stroke="#CBD5E1" strokeWidth={0.6} />);
    if (HELLOO_LUDO_SAFE.includes(i) && startOf < 0) cells.push(<text key={`s${i}`} x={x * u + u / 2} y={y * u + u * 0.72} textAnchor="middle" fontSize={u * 0.62} fill="#94A3B8">★</text>);
  });
  HELLOO_LUDO_LANE.forEach((lane, s) => lane.forEach(([x, y], i) => cells.push(<rect key={`l${s}-${i}`} x={x * u} y={y * u} width={u} height={u} fill={HELLOO_LUDO_FILL[HELLOO_LUDO_COLORS[s]]} stroke="#CBD5E1" strokeWidth={0.6} />)));
  const bases = HELLOO_LUDO_BASE.map(([bx, by], s) => { const c = HELLOO_LUDO_COLORS[s]; const inGame = s < seats.length; return <g key={`b${s}`} opacity={inGame || !seats.length ? 1 : 0.35}><rect x={bx * u} y={by * u} width={6 * u} height={6 * u} fill={HELLOO_LUDO_FILL[c]} /><rect x={(bx + 1) * u} y={(by + 1) * u} width={4 * u} height={4 * u} rx={u * 0.6} fill="#fff" />{[0, 1, 2, 3].map((t) => <circle key={t} cx={(bx + 2 + (t % 2) * 2) * u} cy={(by + 2 + Math.floor(t / 2) * 2) * u} r={u * 0.62} fill={HELLOO_LUDO_SOFT[c]} />)}</g>; });
  const mid = 7.5 * u;
  const centre = <g key="centre">{[["red", `${6 * u},${6 * u} ${6 * u},${9 * u} ${mid},${mid}`], ["green", `${6 * u},${6 * u} ${9 * u},${6 * u} ${mid},${mid}`], ["yellow", `${9 * u},${6 * u} ${9 * u},${9 * u} ${mid},${mid}`], ["blue", `${6 * u},${9 * u} ${9 * u},${9 * u} ${mid},${mid}`]].map(([c, pts]) => <polygon key={c} points={pts} fill={HELLOO_LUDO_FILL[c]} />)}</g>;
  // Tokens, nudged apart when two share a square.
  const placed = [];
  const count = {};
  seats.forEach((_, s) => [0, 1, 2, 3].forEach((t) => {
    const p = Number(tokens[s * 4 + t]);
    const [x, y] = hellooLudoSpot(s, t, Number.isFinite(p) ? p : -1);
    const key = `${x},${y}`;
    const n = count[key] = (count[key] || 0) + 1;
    placed.push({ s, t, p, x: x + (n - 1) * 0.22, y: y - (n - 1) * 0.22 });
  }));
  const ring = movable.length && !disabled;
  return <div style={{ position: "relative", width: size, height: size }}><svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "absolute", inset: 0, borderRadius: 14 }} aria-hidden="true"><rect width={size} height={size} fill="#F8FAFC" />{bases}{cells}{centre}{placed.map(({ s, t, x, y }) => { const c = HELLOO_LUDO_FILL[HELLOO_LUDO_COLORS[s]]; const glow = ring && s === mySeat && movable.includes(t); return <g key={`k${s}-${t}`}>{glow ? <circle cx={x * u} cy={y * u} r={u * 0.78} fill="none" stroke="#7C3AED" strokeWidth={Math.max(2, u * 0.14)}><animate attributeName="r" values={`${u * 0.62};${u * 0.86};${u * 0.62}`} dur="1.1s" repeatCount="indefinite" /></circle> : null}<circle cx={x * u} cy={y * u} r={u * 0.42} fill={c} stroke="#fff" strokeWidth={Math.max(1.4, u * 0.12)} /><circle cx={x * u - u * 0.1} cy={y * u - u * 0.12} r={u * 0.12} fill="rgba(255,255,255,0.7)" /></g>; })}</svg>{onToken && ring ? placed.filter(({ s, t }) => s === mySeat && movable.includes(t)).map(({ t, x, y }) => { const hit = Math.max(36, u * 1.6); return <button key={t} type="button" data-testid={`ludo-token-${t}`} aria-label={`Move token ${t + 1}`} onClick={() => onToken(t)} style={{ position: "absolute", left: x * u - hit / 2, top: y * u - hit / 2, width: hit, height: hit, borderRadius: "50%", border: "none", background: "transparent", cursor: "pointer", padding: 0 }} />; }) : null}</div>;
}
function HellooLudoSeats({ g, mySeat }) {
  const seats = (g && g.seats) || [];
  const tokens = (g && g.tokens) || [];
  return <div data-testid="ludo-seats" style={{ display: "flex", flexWrap: "wrap", gap: 6, justifyContent: "center" }}>{seats.map((_, s) => { const c = HELLOO_LUDO_COLORS[s]; const home = [0, 1, 2, 3].filter((t) => Number(tokens[s * 4 + t]) >= 56).length; const turn = g.status === "playing" && g.turnSeat === s; return <span key={s} style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 9px", borderRadius: 999, background: HELLOO_LUDO_SOFT[c], border: `2px solid ${turn ? HELLOO_LUDO_FILL[c] : "transparent"}`, fontSize: 12, fontWeight: 800, color: T.ink }}><span style={{ width: 10, height: 10, borderRadius: "50%", background: HELLOO_LUDO_FILL[c] }} />{s === mySeat ? "You" : HELLOO_LUDO_NAMES[c]}{home ? <span style={{ fontWeight: 700, color: T.inkSoft }}>· {home} home</span> : null}</span>; })}</div>;
}
function HellooLudoCard({ m }) {
  const g = m.game || {};
  const seat = hellooLudoSeat(m);
  const state = hellooLudoState(m);
  const n = (g.seats || []).length;
  const turnName = HELLOO_LUDO_NAMES[HELLOO_LUDO_COLORS[g.turnSeat]] || "";
  const winName = HELLOO_LUDO_NAMES[HELLOO_LUDO_COLORS[Number(g.winner)]] || "Someone";
  const line = { "can-join": [`${n} of 4 in · join in`, "#059669"], "can-start": [`${n} of 4 in · start when ready`, "#059669"], waiting: [n < 2 ? "Waiting for players" : `${n} of 4 in · waiting to start`, T.inkFaint], roll: ["Your turn · roll", "#059669"], move: ["Your turn · move", "#059669"], "their-turn": [`${turnName}'s turn`, T.inkFaint], watching: [`${turnName}'s turn`, T.inkFaint], won: ["You won 🎉", "#059669"], lost: [`${winName} won`, T.inkSoft], starting: ["Sending…", T.inkFaint] }[state];
  const top = <button type="button" onClick={m.onPlay} disabled={!m.onPlay} aria-label="Open the board" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: 12, border: "none", background: "linear-gradient(135deg,#F5F3FF,#FEF3C7)", cursor: m.onPlay ? "pointer" : "default", textAlign: "left" }}><HellooGameArt kind="ludo" size={46} /><span style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>{HELLOO_LUDO_COLORS.map((c, s) => <span key={c} title={s < n ? (s === seat ? "You" : HELLOO_LUDO_NAMES[c]) : "Free seat"} style={{ width: 22, height: 22, borderRadius: "50%", background: s < n ? HELLOO_LUDO_FILL[c] : "transparent", border: `2px ${s < n ? "solid" : "dashed"} ${s < n ? "#fff" : "#CBD5E1"}`, boxShadow: s === seat ? `0 0 0 2px ${HELLOO_LUDO_FILL[c]}` : "none", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 9, fontWeight: 900, color: "#fff" }}>{s === seat ? "YOU" : ""}</span>)}</span></button>;
  const btn = state === "can-join" ? hellooCardButton("Join", true, m.onAct ? () => m.onAct({ action: "join" }) : null, "game-card-join")
    : state === "can-start" ? hellooCardButton("Start", true, m.onAct ? () => m.onAct({ action: "start" }) : null, "game-card-start")
    : state === "won" || state === "lost" ? hellooCardButton("Again", true, m.onAgain, "game-card-again")
    : hellooCardButton(state === "roll" || state === "move" ? "Play" : "View", state === "roll" || state === "move", m.onPlay, "game-card-play");
  return hellooCardShell("game-card-ludo", state, top, "Ludo", line[0], line[1], btn);
}
function HellooLudoSheet({ m, onAct, onClose, onAgain, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const seat = hellooLudoSeat(m);
  const state = hellooLudoState(m);
  const movable = hellooLudoMovable(g, seat);
  const n = (g.seats || []).length;
  const mine = seat >= 0 ? HELLOO_LUDO_COLORS[seat] : "";
  const turnName = HELLOO_LUDO_NAMES[HELLOO_LUDO_COLORS[g.turnSeat]] || "";
  const winName = HELLOO_LUDO_NAMES[HELLOO_LUDO_COLORS[Number(g.winner)]] || "Someone";
  const say = { "can-join": "Join to play: up to four", "can-start": `${n} players in · start when ready`, waiting: seat === 0 ? "Waiting for someone to join" : "Waiting for the game to start", roll: "Your turn · roll the dice", move: `You rolled ${g.dice} · tap a glowing token`, "their-turn": `${turnName}'s turn`, watching: `${turnName}'s turn`, won: "All four home: you won 🎉", lost: `${winName} won`, starting: "Starting…" }[state];
  const { w, h } = hellooViewport();
  const size = Math.max(220, Math.min(340, w - 32, h - 330));
  const lastSaid = hellooLudoLast(g, seat);
  const shown = g.dice || (g.last && g.last.dice) || 0;
  const buttons = state === "can-join" ? hellooBigButton("Join", () => onAct({ action: "join" }), "ludo-join", busy)
    : state === "can-start" ? hellooBigButton("Start", () => onAct({ action: "start" }), "ludo-start", busy)
    : state === "roll" ? hellooBigButton("Roll", () => onAct({ action: "roll" }), "ludo-roll", busy)
    : (state === "won" || state === "lost") && onAgain ? hellooBigButton("New game", onAgain, "ludo-again")
    : null;
  return <HellooBoardFrame testid="ludo-sheet" label="Ludo" title="Ludo" sub={mine ? `you are ${HELLOO_LUDO_NAMES[mine]}` : `${n} of 4 in`} state={state} say={busy ? "Sending…" : say} sayColor={state === "roll" || state === "move" || state === "won" ? "#059669" : T.inkSoft} error={error} onClose={onClose} buttons={buttons}><div style={{ display: "flex", justifyContent: "center" }}><HellooLudoBoard g={g} size={size} mySeat={seat} movable={movable} disabled={busy} onToken={(t) => onAct({ action: "move", token: t })} /></div><div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 10 }}><HellooLudoDice value={shown} size={38} color={g.last ? HELLOO_LUDO_FILL[HELLOO_LUDO_COLORS[g.last.seat]] || "#7C3AED" : "#7C3AED"} /><span data-testid="ludo-last" style={{ fontSize: 13, fontWeight: 700, color: T.inkSoft, minWidth: 0 }}>{lastSaid || "Roll a 6 to bring a token out"}</span></div><div style={{ marginTop: 10 }}><HellooLudoSeats g={g} mySeat={seat} /></div></HellooBoardFrame>;
}

// ── Word of the day ──────────────────────────────────────────────────────
// One five-letter English word a day, six tries. The server checks each try
// and keeps the game, so it is the same on every phone and nobody can peek.
var HELLOO_WORD_COLORS = { g: "#16A34A", y: "#CA8A04", x: "#94A3B8" };
var HELLOO_WORD_KEYS = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
function hellooWordTz() { try { return -new Date().getTimezoneOffset(); } catch (e) { return 0; } }
function hellooWordDayText(day) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(day || ""));
  if (!m) return "";
  return `${Number(m[3])} ${["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][Number(m[2]) - 1]}`;
}
function HellooWordScreen({ onClose, onShare }) {
  useHellooBackLayer(true, onClose);
  const [word, setWord] = useStateH52(null);
  const [cur, setCur] = useStateH52("");
  const [busy, setBusy] = useStateH52(false);
  const [err, setErr] = useStateH52("");
  const [shared, setShared] = useStateH52(false);
  const [shake, setShake] = useStateH52(0);
  const curRef = useRefH52("");
  curRef.current = cur;
  useEffectH51(() => {
    let live = true;
    hellooApi.wordToday(hellooWordTz()).then((r) => { if (live) setWord(r && r.word ? r.word : null); }).catch((e) => { if (live) setErr((e && e.message) || "Word of the day is not loading right now."); });
    return () => { live = false; };
  }, []);
  const done = Boolean(word && word.done);
  const tap = async (k) => {
    if (!word || done || busy) return;
    setErr("");
    if (k === "back") { setCur((c) => c.slice(0, -1)); return; }
    if (k === "enter") {
      const g = curRef.current;
      if (g.length !== 5) { setErr("Five letters, please."); setShake((n) => n + 1); return; }
      setBusy(true);
      try {
        const r = await hellooApi.wordGuess(g, hellooWordTz());
        if (r && r.word) { setWord(r.word); setCur(""); }
      } catch (e) {
        const b = e && e.body;
        setErr((b && b.message) || (e && e.message) || "That did not go through.");
        setShake((n) => n + 1);
      }
      setBusy(false);
      return;
    }
    setCur((c) => (c.length < 5 ? c + k : c));
  };
  const tapRef = useRefH52(tap);
  tapRef.current = tap;
  useEffectH51(() => {
    const on = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Enter") tapRef.current("enter");
      else if (e.key === "Backspace") tapRef.current("back");
      else if (/^[a-zA-Z]$/.test(e.key)) tapRef.current(e.key.toLowerCase());
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);
  const guesses = (word && word.guesses) || [];
  const rows = (word && word.rows) || [];
  const keyState = {};
  guesses.forEach((g, i) => g.split("").forEach((ch, j) => { const s = (rows[i] || "")[j]; const rank = { g: 3, y: 2, x: 1 }; if (!keyState[ch] || rank[s] > rank[keyState[ch]]) keyState[ch] = s; }));
  const { w, h } = hellooViewport();
  // Tiles as big as fit: across the width, and down a short phone with the
  // keyboard still showing.
  const tile = Math.floor(Math.max(34, Math.min(58, (w - 40 - 4 * 6) / 5, (h - 330) / 6 - 6)));
  const keyW = Math.max(24, Math.min(40, (w - 16 - 9 * 5) / 10));
  const keyH = Math.max(40, Math.min(52, (h - tile * 6 - 260) / 3));
  const grid = Array.from({ length: 6 }, (_, i) => {
    const g = i < guesses.length ? guesses[i] : i === guesses.length && !done ? cur : "";
    const pat = rows[i] || "";
    return <div key={i} style={{ display: "flex", gap: 6, justifyContent: "center", animation: i === guesses.length && shake ? "hlWordShake 0.35s" : "none" }} data-testid={`word-row-${i}`}>{Array.from({ length: 5 }, (_, j) => { const ch = g[j] || ""; const s = pat[j]; return <span key={j} style={{ width: tile, height: tile, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", fontSize: tile * 0.5, fontWeight: 900, fontFamily: T.fontDisplay, textTransform: "uppercase", color: s ? "#fff" : T.ink, background: s ? HELLOO_WORD_COLORS[s] : T.surface, border: s ? "none" : `2px solid ${ch ? T.inkFaint : T.line}`, boxSizing: "border-box" }}>{ch}</span>; })}</div>;
  });
  const key = (k, label, wide = false) => { const s = keyState[k]; return <button key={k} type="button" data-testid={`word-key-${k}`} onClick={() => tap(k)} disabled={!word || done || busy} className="v2-tap" style={{ width: wide ? keyW * 1.5 + 2 : keyW, height: keyH, borderRadius: 7, border: "none", padding: 0, background: s ? HELLOO_WORD_COLORS[s] : T.surfaceAlt, color: s ? "#fff" : T.ink, fontSize: wide ? 11 : 15, fontWeight: 800, textTransform: label ? "none" : "uppercase", cursor: "pointer", fontFamily: T.fontBody, flexShrink: 0 }}>{label || k}</button>; };
  const tries = guesses.length;
  return <div role="dialog" aria-modal="true" aria-label="Word of the day" data-testid="word-screen" data-state={!word ? "loading" : done ? (word.won ? "won" : "lost") : "playing"} style={{ position: "absolute", inset: 0, zIndex: 80, background: T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody, overflow: "hidden" }}><style>{"@keyframes hlWordShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}"}</style><div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(10px + env(safe-area-inset-top, 0px)) 12px 6px" }}><button type="button" data-testid="word-close" onClick={onClose} aria-label="Back to chat" className="v2-tap" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: T.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><HlGameX size={18} color={T.ink} /></button><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 17, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay }}>Word of the day</span><span style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: T.inkFaint }}>{word ? `${hellooWordDayText(word.day)} · English · ${Math.min(tries + (done ? 0 : 1), 6)} of 6` : "Loading…"}</span></span></div><div style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 6, padding: "4px 0" }}>{grid}</div><div style={{ minHeight: 22, textAlign: "center", padding: "0 16px", fontSize: 13, fontWeight: 800, color: err ? T.negative : T.inkSoft }} role={err ? "alert" : undefined} data-testid="word-say">{err || (busy ? "Checking…" : done ? (word.won ? `Got it in ${tries} 🎉` : `The word was ${String(word.answer || "").toUpperCase()}`) : word ? "Green: right place · Gold: in the word" : "")}</div>{done ? <div style={{ display: "flex", gap: 10, padding: "10px 16px calc(14px + env(safe-area-inset-bottom, 0px))" }}><button type="button" onClick={onClose} className="v2-tap" style={{ flex: 1, minHeight: 48, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, color: T.inkSoft, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Back to chat</button>{onShare ? hellooBigButton(shared ? "Sent" : "Send to chat", shared ? null : () => { setShared(true); onShare(word); }, "word-share", shared) : null}</div> : <div data-testid="word-keyboard" style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "center", padding: "8px 6px calc(10px + env(safe-area-inset-bottom, 0px))" }}>{HELLOO_WORD_KEYS.map((row, r) => <div key={r} style={{ display: "flex", gap: 5, justifyContent: "center" }}>{r === 2 ? key("enter", "Enter", true) : null}{row.split("").map((k) => key(k))}{r === 2 ? key("back", "⌫", true) : null}</div>)}</div>}</div>;
}
function HellooWordCard({ m }) {
  const g = m.game || {};
  const rows = Array.isArray(g.rows) ? g.rows : [];
  const won = Number(g.tries) > 0;
  const mineCard = m.from === "me";
  const top = <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, background: "linear-gradient(135deg,#ECFCCB,#FEF9C3)" }}><div style={{ display: "flex", flexDirection: "column", gap: 3 }}>{rows.map((r, i) => <div key={i} style={{ display: "flex", gap: 3 }}>{r.split("").map((s, j) => <span key={j} style={{ width: 13, height: 13, borderRadius: 3, background: HELLOO_WORD_COLORS[s] || "#E5E7EB" }} />)}</div>)}</div><div style={{ minWidth: 0 }}><div style={{ fontSize: 11.5, fontWeight: 800, color: "#3F6212" }}>Word of the day</div><div style={{ fontSize: 11, fontWeight: 700, color: "#65A30D" }}>{hellooWordDayText(g.day)}</div><div style={{ fontSize: 20, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay, lineHeight: 1.15 }}>{won ? `${g.tries}/6` : "X/6"}</div></div></div>;
  return hellooCardShell("game-card-word", won ? "won" : "lost", top, won ? `Got it in ${g.tries}` : "Not today", mineCard ? "Your result" : "Can you beat it?", T.inkSoft, hellooCardButton(mineCard ? "Open" : "Play", !mineCard, m.onPlay, "game-card-word-play"));
}
