// src/screens/Games.jsx
//
// Games inside a chat (11 Dec 2026). The server (GLOOBAL lib/hellooGames.js)
// owns the rules: a tic-tac-toe board lives on its chat message, every move
// goes to the server, which checks it and decides the winner, and both phones
// get the new board live. Phal Kaat is played on the phone alone; only its
// final score can be sent to the chat ("beat my score").
//
// Just for fun: no money, no bets, no prizes — ever.
import { useState as useStateH51, useEffect as useEffectH50, useRef as useRefH51 } from "react";
import { Gamepad2 as HlGame, X as HlGameX, RotateCcw as HlGameAgain } from "lucide-react";

var HELLOO_GAME_HANDLE_KEY = "helloo.gameHandle.y";
var HELLOO_PHAL_BEST_KEY = "helloo.phalKaat.best";
var HELLOO_PHAL_SECONDS = 60;

// ── The game button on the left edge ─────────────────────────────────────
// Sits against the left edge of a chat. Drag it up or down to wherever it is
// out of the way; it always stays on the left, and the phone remembers where.
// A tap (no drag) opens the games.
function hellooGameHandleRead() {
  try { const v = Number(localStorage.getItem(HELLOO_GAME_HANDLE_KEY)); return Number.isFinite(v) && v > 0 && v < 1 ? v : 0.55; } catch (e) { return 0.55; }
}
function HellooGameHandle({ onOpen }) {
  const [frac, setFrac] = useStateH51(hellooGameHandleRead);
  const box = useRefH51(null);
  const drag = useRefH51(null);
  const bounds = () => {
    const parent = box.current && box.current.parentElement;
    const h = (parent && parent.clientHeight) || window.innerHeight;
    // Clear of the chat's header at the top and the typing bar at the bottom.
    return { h, min: Math.min(0.45, 110 / h), max: Math.max(0.55, (h - 150) / h) };
  };
  const clamp = (f) => { const b = bounds(); return Math.max(b.min, Math.min(b.max, f)); };
  useEffectH50(() => { setFrac((f) => clamp(f)); }, []);
  const down = (e) => {
    drag.current = { y: e.clientY, from: frac, moved: false, id: e.pointerId };
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) { /* fine */ }
  };
  const move = (e) => {
    const d = drag.current; if (!d) return;
    const dy = e.clientY - d.y;
    if (!d.moved && Math.abs(dy) < 6) return;
    d.moved = true;
    setFrac(clamp(d.from + dy / bounds().h));
  };
  // Opens on the click, never on the finger lifting: opened on lifting, the
  // tap's own click then landed on whatever the sheet put under the finger
  // (it started Phal Kaat by itself). A drag swallows its click.
  const dragged = useRefH51(false);
  const up = () => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    if (!d.moved) return;
    dragged.current = true;
    setFrac((f) => { try { localStorage.setItem(HELLOO_GAME_HANDLE_KEY, String(f)); } catch (e) { /* this phone only */ } return f; });
  };
  return <button ref={box} type="button" data-testid="helloo-game-handle" data-no-tab-swipe="1" aria-label="Games: play with them, or alone while you wait" title="Games" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }} onClick={() => { if (dragged.current) { dragged.current = false; return; } if (onOpen) onOpen(); }} className="v2-tap" style={{ position: "absolute", left: 0, top: `${frac * 100}%`, transform: "translateY(-50%)", zIndex: 25, width: 36, height: 50, border: "none", borderRadius: "0 18px 18px 0", background: "linear-gradient(135deg,#FB923C,#EA580C)", boxShadow: "0 6px 18px rgba(234,88,12,0.35)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "grab", padding: "0 2px 0 0", touchAction: "none", userSelect: "none" }}><HlGame size={19} color="#fff" strokeWidth={2.2} /></button>;
}

// ── Small pictures for each game ─────────────────────────────────────────
function HellooGameArt({ kind, size = 54 }) {
  const s = size;
  if (kind === "ttt") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#FEF3C7" /><path d="M21 12v30M33 12v30M12 21h30M12 33h30" stroke="#B45309" strokeWidth="2.4" strokeLinecap="round" /><path d="M14 14l5 5M19 14l-5 5" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" /><circle cx="27" cy="27" r="3.2" fill="none" stroke="#2563EB" strokeWidth="2.4" /><path d="M35 35l5 5M40 35l-5 5" stroke="#DC2626" strokeWidth="2.6" strokeLinecap="round" /></svg>;
  if (kind === "chess") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#EDE9FE" />{[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => (r + c) % 2 ? <rect key={r + "" + c} x={11 + c * 8} y={11 + r * 8} width="8" height="8" fill="#8B5CF6" /> : null))}<text x="27" y="35" textAnchor="middle" fontSize="22" fill="#1E1B4B">♞</text></svg>;
  if (kind === "ludo") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#fff" stroke="#E5E7EB" /><rect x="9" y="9" width="15" height="15" rx="3" fill="#EF4444" /><rect x="30" y="9" width="15" height="15" rx="3" fill="#22C55E" /><rect x="9" y="30" width="15" height="15" rx="3" fill="#3B82F6" /><rect x="30" y="30" width="15" height="15" rx="3" fill="#EAB308" /><path d="M27 21l6 6-6 6-6-6z" fill="#7C3AED" /></svg>;
  if (kind === "fruit") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#DCFCE7" /><ellipse cx="22" cy="30" rx="10" ry="12" fill="#F59E0B" transform="rotate(-20 22 30)" /><path d="M24 18c2-4 6-5 8-4-2 3-5 4-8 4z" fill="#16A34A" /><circle cx="36" cy="22" r="7" fill="#78350F" /><path d="M10 44L44 10" stroke="#fff" strokeWidth="3" strokeLinecap="round" opacity="0.9" /></svg>;
  if (kind === "c4") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#DBEAFE" /><rect x="9" y="12" width="36" height="30" rx="5" fill="#2563EB" />{[0, 1, 2, 3].map((c) => [0, 1, 2].map((r) => <circle key={c + "" + r} cx={15 + c * 8} cy={18 + r * 9} r="3.2" fill={r === 2 && c < 3 ? (c % 2 ? "#FACC15" : "#EF4444") : r === 1 && c === 1 ? "#EF4444" : "#fff"} />))}</svg>;
  if (kind === "word") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#ECFCCB" />{["#16A34A", "#CA8A04", "#94A3B8", "#16A34A", "#16A34A"].map((c, i) => <rect key={i} x={7 + i * 8.4} y="21" width="7" height="12" rx="2" fill={c} />)}</svg>;
  if (kind === "snakes") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#FEF3C7" /><path d="M14 40 L22 14 M22 40 L30 14" stroke="#B45309" strokeWidth="3" strokeLinecap="round" /><path d="M16 34 H24 M18 27 H26 M20 20 H28" stroke="#B45309" strokeWidth="2.4" /><path d="M42 14 C30 20 46 28 34 34 C28 38 36 42 32 44" stroke="#16A34A" strokeWidth="4.5" fill="none" strokeLinecap="round" /><circle cx="42" cy="14" r="4" fill="#16A34A" /></svg>;
  if (kind === "draw") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#FCE7F3" /><rect x="10" y="12" width="34" height="26" rx="4" fill="#fff" /><path d="M15 32 C20 20 26 34 31 22 S40 26 39 18" stroke="#DB2777" strokeWidth="2.6" fill="none" strokeLinecap="round" /><path d="M33 44 L44 33 L47 36 L36 47 Z" fill="#7C3AED" /><path d="M33 44 L31 49 L36 47 Z" fill="#F59E0B" /></svg>;
  if (kind === "battle") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#E0F2FE" /><path d="M8 38 Q14 34 20 38 T32 38 T46 38" stroke="#0284C7" strokeWidth="2.4" fill="none" /><path d="M12 31 H42 L37 37 H17 Z" fill="#334155" /><rect x="22" y="24" width="10" height="7" rx="1" fill="#475569" /><rect x="26" y="18" width="2.4" height="7" fill="#475569" /><circle cx="40" cy="15" r="5" fill="#F97316" /><circle cx="40" cy="15" r="2.4" fill="#FDE047" /></svg>;
  if (kind === "dots") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#EDE9FE" /><rect x="15" y="15" width="12" height="12" fill="#C4B5FD" /><path d="M15 15 H27 V27 H15 Z M27 15 H39 M39 27 V39 M15 39 H27" stroke="#5B21B6" strokeWidth="2.6" fill="none" strokeLinecap="round" />{[15, 27, 39].map((x) => [15, 27, 39].map((y) => <circle key={x + "-" + y} cx={x} cy={y} r="2.8" fill="#1F1535" />))}</svg>;
  if (kind === "bingo") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#FFE4E6" /><rect x="10" y="10" width="34" height="34" rx="6" fill="#fff" />{[0, 1, 2, 3].map((r) => [0, 1, 2, 3].map((c) => <rect key={r + "" + c} x={13 + c * 7.4} y={13 + r * 7.4} width="6" height="6" rx="1.5" fill={r === c ? "#E11D48" : "#FECDD3"} />))}<path d="M12 12 L42 42" stroke="#9F1239" strokeWidth="2.2" strokeLinecap="round" /></svg>;
  if (kind === "emoji") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#FEF3C7" /><rect x="9" y="15" width="36" height="24" rx="4" fill="#1F1535" />{[13, 21, 29, 37].map((x) => <rect key={x} x={x} y="17" width="4" height="3" rx="1" fill="#FDE68A" />)}{[13, 21, 29, 37].map((x) => <rect key={"b" + x} x={x} y="34" width="4" height="3" rx="1" fill="#FDE68A" />)}<circle cx="27" cy="27" r="5" fill="#F59E0B" /><path d="M25 25 L30 27 L25 29 Z" fill="#1F1535" /></svg>;
  if (kind === "sudoku") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#E0F2FE" /><rect x="11" y="11" width="32" height="32" rx="3" fill="#fff" stroke="#0369A1" strokeWidth="1.6" /><path d="M21.7 11v32M32.3 11v32M11 21.7h32M11 32.3h32" stroke="#0369A1" strokeWidth="1" /><text x="16.3" y="19.5" fontSize="8" textAnchor="middle" fill="#0C4A6E" fontWeight="700">5</text><text x="27" y="30" fontSize="8" textAnchor="middle" fill="#0C4A6E" fontWeight="700">3</text></svg>;
  return null;
}

// ── The Play sheet ───────────────────────────────────────────────────────
// Four to a row, so seven games and the note fit a small phone unscrolled.
// The Play sheet. Four to a row, names only (a short note only when a game
// can't be played here), so all thirteen fit a small phone unscrolled.
function HellooGamesSheet({ person, group = false, onClose, onPick }) {
  const first = person && person.name ? String(person.name).split(" ")[0] : "them";
  // A short phone (17 games now): smaller pictures, so all fit unscrolled.
  const short = typeof window !== "undefined" && window.innerHeight < 640;
  const art = short ? 34 : 44, padY = short ? 3 : 6;
  const tile = (kind, name, opts = {}) => { const off = opts.soon || (opts.two && group); return <button key={kind} type="button" data-testid={`game-${kind}`} disabled={off || !onPick} onClick={() => onPick && onPick(kind)} className="v2-tap" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: `${padY}px 1px`, minWidth: 0, border: "none", background: "none", cursor: off ? "default" : "pointer", opacity: off ? 0.45 : 1, fontFamily: T.fontBody }}><HellooGameArt kind={kind} size={art} /><span style={{ fontSize: 11.5, fontWeight: 800, color: T.ink, lineHeight: 1.15, textAlign: "center" }}>{name}</span>{off ? <span style={{ fontSize: 10, fontWeight: 700, color: opts.soon ? T.accent : T.inkFaint, marginTop: -2 }}>{opts.soon ? "Soon" : "For two"}</span> : null}</button>; };
  const head = (t) => <div style={{ fontSize: 11, fontWeight: 800, color: T.inkSoft, textTransform: "uppercase", letterSpacing: 0.5, margin: "4px 2px 0" }}>{t}</div>;
  const grid = { display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", rowGap: 2 };
  return <HellooSheet onClose={onClose} label="Play" title="Play"><div data-testid="games-sheet">{head(group ? "Play in this group" : `Play with ${first}`)}<div style={grid}>{tile("ttt", "Tic-tac-toe", { two: true })}{tile("c4", "Connect Four", { two: true })}{tile("chess", group ? "Chess cup" : "Chess", { two: false })}{tile("battle", "Battleship", { two: true })}{tile("ludo", "Ludo")}{tile("draw", "Draw & Guess")}{tile("bingo", "Bingo")}{tile("dots", "Dots & Boxes")}{tile("snakes", "Snakes & Ladders")}</div>{head("Play alone while you wait")}<div style={grid}>{tile("fruit", "Phal Kaat")}{tile("word", "Word of the day")}{tile("sudoku", "Sudoku")}{tile("emoji", "Emoji movie")}{HELLOO_PUZZLES.map((x) => <button key={x.kind} type="button" data-testid={`game-${x.kind}`} disabled={!onPick} onClick={() => onPick && onPick(x.kind)} className="v2-tap" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: `${padY}px 1px`, minWidth: 0, border: "none", background: "none", cursor: "pointer", fontFamily: T.fontBody }}>{hellooPuzzleArt(x.kind, art)}<span style={{ fontSize: 11.5, fontWeight: 800, color: T.ink, lineHeight: 1.15, textAlign: "center" }}>{x.name}</span></button>)}</div><div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, padding: "8px 12px", borderRadius: 14, background: T.surfaceAlt, fontSize: 12, fontWeight: 700, color: T.inkSoft }}><HlShield size={15} color={T.inkSoft} />Just for fun: no money, no bets, no prizes.</div></div></HellooSheet>;
}

// ── Tic-tac-toe ──────────────────────────────────────────────────────────
function hellooTttMine(m) {
  const g = m.game || {};
  if (g.status === "over") return g.winner === "draw" ? "draw" : g.winner && g.winner === m.myMark ? "won" : g.winner ? "lost" : "over";
  if (!g.turn) return "starting";
  return g.turn === m.myMark ? "your-turn" : "their-turn";
}
function HellooTttBoard({ board = ".........", line = [], size = 240, onCell, mine = "", disabled = false }) {
  const cell = size / 3;
  const mark = (ch, i) => {
    const cx = (i % 3) * cell + cell / 2, cy = Math.floor(i / 3) * cell + cell / 2, r = cell * 0.26;
    if (ch === "x") return <path d={`M${cx - r} ${cy - r}L${cx + r} ${cy + r}M${cx + r} ${cy - r}L${cx - r} ${cy + r}`} stroke="#DC2626" strokeWidth={Math.max(2.4, cell * 0.09)} strokeLinecap="round" />;
    if (ch === "o") return <circle cx={cx} cy={cy} r={r} fill="none" stroke="#2563EB" strokeWidth={Math.max(2.4, cell * 0.09)} />;
    return null;
  };
  return <div style={{ position: "relative", width: size, height: size }}><svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ position: "absolute", inset: 0 }} aria-hidden="true"><rect width={size} height={size} rx={size * 0.08} fill="#FFFBEB" />{line && line.length === 3 ? line.map((i) => <rect key={i} x={(i % 3) * cell + 3} y={Math.floor(i / 3) * cell + 3} width={cell - 6} height={cell - 6} rx={cell * 0.14} fill="#FDE68A" />) : null}<path d={`M${cell} ${size * 0.06}V${size * 0.94}M${cell * 2} ${size * 0.06}V${size * 0.94}M${size * 0.06} ${cell}H${size * 0.94}M${size * 0.06} ${cell * 2}H${size * 0.94}`} stroke="#B45309" strokeWidth={Math.max(1.6, size * 0.012)} strokeLinecap="round" />{board.split("").map((ch, i) => <g key={i}>{mark(ch, i)}</g>)}</svg>{onCell ? <div style={{ position: "absolute", inset: 0, display: "grid", gridTemplateColumns: "repeat(3, 1fr)" }}>{board.split("").map((ch, i) => <button key={i} type="button" data-testid={`ttt-cell-${i}`} aria-label={ch === "." ? `Square ${i + 1}, empty` : `Square ${i + 1}, ${ch.toUpperCase()}`} disabled={disabled || ch !== "."} onClick={() => onCell(i)} style={{ border: "none", background: "transparent", cursor: disabled || ch !== "." ? "default" : "pointer", padding: 0 }} />)}</div> : null}</div>;
}

function HellooGameCard({ m, person }) {
  const g = m.game || {};
  if (g.type === "chess") return <HellooChessCard m={m} person={person} />;
  if (g.type === "cup") return <HellooCupCard m={m} />;
  if (g.type === "battle") return <HellooBattleCard m={m} person={person} />;
  if (g.type === "snakes") return <HellooSnakesCard m={m} />;
  if (g.type === "dots") return <HellooDotsCard m={m} />;
  if (g.type === "bingo") return <HellooBingoCard m={m} />;
  if (g.type === "draw") return <HellooDrawCard m={m} />;
  if (g.type === "sudoku") return <HellooSudokuCard m={m} />;
  if (g.type === "emoji") return <HellooEmojiCard m={m} />;
  if (g.type === "puzzle") return <HellooPuzzleCard m={m} />;
  if (g.type === "c4") return <HellooC4Card m={m} person={person} />;
  if (g.type === "ludo") return <HellooLudoCard m={m} />;
  if (g.type === "word") return <HellooWordCard m={m} />;
  const card = { width: 236, borderRadius: 18, overflow: "hidden", background: T.surface, boxShadow: T.shadowCard, border: `1px solid ${T.line}` };
  const btn = (label, on, onClick, testid) => <button type="button" data-testid={testid} onClick={onClick} disabled={!onClick} className="v2-tap" style={{ padding: "7px 14px", borderRadius: 999, border: "none", background: on ? T.gradButton : T.surfaceAlt, color: on ? "#fff" : T.inkSoft, fontSize: 12.5, fontWeight: 800, cursor: onClick ? "pointer" : "default", fontFamily: T.fontBody, flexShrink: 0 }}>{label}</button>;
  if (g.type === "fruit") {
    const mineCard = m.from === "me";
    return <div data-testid="game-card-fruit" style={card}><div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, background: "linear-gradient(135deg,#DCFCE7,#FEF9C3)" }}><HellooGameArt kind="fruit" size={46} /><div><div style={{ fontSize: 11.5, fontWeight: 800, color: "#166534" }}>Phal Kaat</div><div style={{ fontSize: 24, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay, lineHeight: 1.1 }}>{Number(g.score) || 0} pts</div></div></div><div style={{ padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}><span style={{ fontSize: 12, fontWeight: 700, color: T.inkSoft }}>{mineCard ? "Your score" : "Beat my score?"}</span>{btn(mineCard ? "Play again" : "Play", true, m.onPlay, "game-card-fruit-play")}</div></div>;
  }
  const state = hellooTttMine(m);
  const first = person && person.name ? String(person.name).split(" ")[0] : "Them";
  const line = { "your-turn": ["Your turn", "#059669"], "their-turn": [`${first}'s turn`, T.inkFaint], won: ["You won 🎉", "#059669"], lost: [`${first} won`, T.inkSoft], draw: ["A draw", T.inkSoft], starting: ["Sending…", T.inkFaint], over: ["Game over", T.inkSoft] }[state];
  const over = state === "won" || state === "lost" || state === "draw" || state === "over";
  return <div data-testid="game-card-ttt" data-state={state} style={card}><button type="button" onClick={m.onPlay} disabled={!m.onPlay} aria-label="Open the board" style={{ display: "flex", justifyContent: "center", width: "100%", padding: 10, border: "none", background: "#FEF3C7", cursor: m.onPlay ? "pointer" : "default" }}><HellooTttBoard board={g.board || "........."} line={g.line} size={132} /></button><div style={{ padding: "10px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}><span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 13, fontWeight: 800, color: T.ink }}>Tic-tac-toe</span><span style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: line[1] }}>{line[0]}</span></span>{over ? btn("Again", true, m.onAgain, "game-card-again") : btn(state === "your-turn" ? "Play" : "View", state === "your-turn", m.onPlay, "game-card-play")}</div></div>;
}

function HellooTttSheet({ m, person, onMove, onClose, onAgain, busy = false, error = "" }) {
  useHellooBackLayer(true, onClose);
  const g = (m && m.game) || {};
  const state = m ? hellooTttMine(m) : "starting";
  const first = person && person.name ? String(person.name).split(" ")[0] : "Them";
  const say = { "your-turn": `Your turn · you are ${m && m.myMark === "o" ? "O" : "X"}`, "their-turn": `Waiting for ${first}…`, won: "You won 🎉", lost: `${first} won`, draw: "A draw", starting: "Starting…", over: "Game over" }[state];
  const over = state === "won" || state === "lost" || state === "draw" || state === "over";
  const width = Math.min(300, (typeof window !== "undefined" ? window.innerWidth : 360) - 60);
  return <div role="dialog" aria-modal="true" aria-label="Tic-tac-toe" data-testid="ttt-sheet" data-state={state} style={{ position: "absolute", inset: 0, zIndex: 70, display: "flex", flexDirection: "column", justifyContent: "flex-end" }}><div onClick={onClose} style={{ position: "absolute", inset: 0, background: "rgba(15,12,35,0.35)" }} /><div style={{ position: "relative", background: T.bg, borderRadius: "26px 26px 0 0", padding: "10px 18px calc(18px + env(safe-area-inset-bottom, 0px))", boxShadow: "0 -12px 40px rgba(15,12,35,0.25)" }}><div style={{ width: 40, height: 4, borderRadius: 99, background: T.line, margin: "0 auto 12px" }} /><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}><span style={{ fontSize: 17, fontWeight: 800, color: T.ink, fontFamily: T.fontDisplay }}>Tic-tac-toe</span><span style={{ fontSize: 12, fontWeight: 700, color: T.inkFaint }}>you vs {first}</span></div><div style={{ display: "flex", justifyContent: "center" }}><HellooTttBoard board={g.board || "........."} line={g.line} size={width} onCell={onMove} disabled={busy || state !== "your-turn"} /></div><div data-testid="ttt-say" style={{ textAlign: "center", marginTop: 14, fontSize: 15, fontWeight: 800, color: state === "your-turn" || state === "won" ? "#059669" : T.inkSoft }}>{busy ? "Sending your move…" : say}</div>{error ? <div role="alert" data-testid="ttt-error" style={{ textAlign: "center", marginTop: 6, fontSize: 12.5, fontWeight: 700, color: T.negative }}>{error}</div> : null}<div style={{ display: "flex", gap: 10, marginTop: 16 }}><button type="button" onClick={onClose} className="v2-tap" style={{ flex: 1, minHeight: 48, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, color: T.inkSoft, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Back to chat</button>{over && onAgain ? <button type="button" data-testid="ttt-again" onClick={onAgain} className="v2-tap" style={{ flex: 1, minHeight: 48, borderRadius: 999, border: "none", background: T.gradButton, color: "#fff", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>New game</button> : null}</div></div></div>;
}

// ── Phal Kaat ────────────────────────────────────────────────────────────
// Fruit flies up from the bottom; swipe across it to cut it. One point a
// fruit, a bonus for two or more in one swipe. Cutting a chilli costs a
// life; three chillies end the round early. Sixty seconds a round.
var HELLOO_PHAL_KINDS = [
  { name: "mango", skin: "#F59E0B", flesh: "#FDE68A", r: 1, leaf: true },
  { name: "coconut", skin: "#78350F", flesh: "#FEF3C7", r: 0.95 },
  { name: "lemon", skin: "#FACC15", flesh: "#FEF9C3", r: 0.8 },
  { name: "guava", skin: "#65A30D", flesh: "#FBCFE8", r: 0.9, leaf: true },
  { name: "orange", skin: "#F97316", flesh: "#FED7AA", r: 0.9 },
];
function hellooPhalBest() { try { return Math.max(0, Number(localStorage.getItem(HELLOO_PHAL_BEST_KEY)) || 0); } catch (e) { return 0; } }
function hellooSegDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay; const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  const x = ax + t * dx, y = ay + t * dy;
  return Math.hypot(px - x, py - y);
}
function HellooPhalKaat({ onClose, onSend }) {
  const canvas = useRefH51(null);
  const [round, setRound] = useStateH51(1);
  const [hud, setHud] = useStateH51({ score: 0, lives: 3, left: HELLOO_PHAL_SECONDS });
  const [result, setResult] = useStateH51(null); // { score, best, why }
  const [sent, setSent] = useStateH51(false);
  const st = useRefH51(null);
  useHellooBackLayer(true, onClose);
  const finish = (why) => {
    const s = st.current; if (!s || s.over) return;
    s.over = true;
    const was = hellooPhalBest();
    const best = Math.max(was, s.score);
    try { localStorage.setItem(HELLOO_PHAL_BEST_KEY, String(best)); } catch (e) { /* this phone only */ }
    setResult({ score: s.score, best, newBest: s.score > was && s.score > 0, why });
  };
  useEffectH50(() => {
    const cv = canvas.current; if (!cv) return undefined;
    const ctx = cv.getContext("2d");
    let W = 0, H = 0, dpr = 1, raf = 0;
    const size = () => { dpr = Math.min(2, window.devicePixelRatio || 1); W = cv.clientWidth; H = cv.clientHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    size();
    const s = { objs: [], bits: [], pops: [], trail: [], score: 0, lives: 3, started: performance.now(), last: performance.now(), spawnAt: performance.now() + 400, over: false, down: false, swipeCuts: 0, swipeAt: 0, flash: 0, shown: "" };
    st.current = s;
    setHud({ score: 0, lives: 3, left: HELLOO_PHAL_SECONDS });
    setResult(null); setSent(false);
    const unit = () => Math.max(22, Math.min(36, W * 0.075));
    const spawn = (now) => {
      const n = Math.random() < 0.25 ? 3 : Math.random() < 0.55 ? 2 : 1;
      const g = H * 1.5;
      for (let i = 0; i < n; i++) {
        const chilli = Math.random() < 0.14;
        const k = HELLOO_PHAL_KINDS[Math.floor(Math.random() * HELLOO_PHAL_KINDS.length)];
        const r = chilli ? unit() * 0.85 : unit() * k.r;
        const x = W * (0.15 + Math.random() * 0.7);
        const peak = H * (0.45 + Math.random() * 0.35);
        const vy = -Math.sqrt(2 * g * peak);
        const vx = ((W / 2 - x) / 1.3) * (0.4 + Math.random() * 0.8);
        s.objs.push({ x, y: H + r, vx, vy, r, g, kind: chilli ? null : k, chilli, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 4, born: now });
      }
      s.spawnAt = now + 650 + Math.random() * 550;
    };
    const cutAt = (ax, ay, bx, by, now) => {
      for (const o of s.objs) {
        if (o.cut) continue;
        if (hellooSegDist(o.x, o.y, ax, ay, bx, by) > o.r + 4) continue;
        o.cut = true;
        const ang = Math.atan2(by - ay, bx - ax);
        if (o.chilli) {
          s.lives -= 1; s.flash = now;
          s.pops.push({ x: o.x, y: o.y, text: "−1 ❤", color: "#FCA5A5", at: now });
          if (s.lives <= 0) finish("chilli");
        } else {
          s.score += 1; s.swipeCuts += 1;
          if (s.swipeCuts >= 2) { s.score += 1; s.pops.push({ x: o.x, y: o.y - o.r, text: `+${s.swipeCuts} combo`, color: "#FDE68A", at: now }); }
          for (const side of [-1, 1]) s.bits.push({ x: o.x, y: o.y, vx: o.vx * 0.5 + Math.cos(ang + side * Math.PI / 2) * 120, vy: o.vy * 0.3 + Math.sin(ang + side * Math.PI / 2) * 120 - 60, r: o.r, kind: o.kind, rot: ang + (side > 0 ? 0 : Math.PI), vr: side * 3, g: o.g, born: now });
        }
      }
    };
    const pt = (e) => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
    const down = (e) => { if (s.over) return; s.down = true; s.swipeCuts = 0; s.trail = [pt(e)]; try { cv.setPointerCapture(e.pointerId); } catch (er) { /* fine */ } };
    const move = (e) => {
      if (!s.down || s.over) return;
      const p = pt(e); const prev = s.trail[s.trail.length - 1];
      s.trail.push(p);
      if (prev) cutAt(prev.x, prev.y, p.x, p.y, p.t);
    };
    const up = () => { s.down = false; s.swipeCuts = 0; };
    cv.addEventListener("pointerdown", down);
    cv.addEventListener("pointermove", move);
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    window.addEventListener("resize", size);
    // Leaving the app ends the round, so the clock never runs unseen.
    const hide = () => { if (document.hidden) finish("left"); };
    document.addEventListener("visibilitychange", hide);
    const drawFruit = (o, half) => {
      ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(o.rot);
      if (o.chilli) {
        ctx.fillStyle = "#DC2626";
        ctx.beginPath(); ctx.moveTo(0, -o.r); ctx.bezierCurveTo(o.r * 0.6, -o.r * 0.4, o.r * 0.5, o.r * 0.8, 0, o.r * 1.15); ctx.bezierCurveTo(-o.r * 0.35, o.r * 0.7, -o.r * 0.35, -o.r * 0.4, 0, -o.r); ctx.fill();
        ctx.strokeStyle = "#16A34A"; ctx.lineWidth = 4; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(0, -o.r); ctx.quadraticCurveTo(o.r * 0.2, -o.r * 1.4, o.r * 0.6, -o.r * 1.45); ctx.stroke();
      } else if (half) {
        ctx.fillStyle = o.kind.skin; ctx.beginPath(); ctx.ellipse(0, 0, o.r, o.r * 1.1, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = o.kind.flesh; ctx.beginPath(); ctx.ellipse(0, 0, o.r * 0.82, o.r * 0.9, 0, 0, Math.PI); ctx.fill();
      } else {
        ctx.fillStyle = o.kind.skin; ctx.beginPath(); ctx.ellipse(0, 0, o.r, o.r * 1.1, 0, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.beginPath(); ctx.ellipse(-o.r * 0.35, -o.r * 0.4, o.r * 0.25, o.r * 0.35, 0, 0, Math.PI * 2); ctx.fill();
        if (o.kind.leaf) { ctx.fillStyle = "#16A34A"; ctx.beginPath(); ctx.ellipse(o.r * 0.35, -o.r * 1.1, o.r * 0.38, o.r * 0.16, -0.5, 0, Math.PI * 2); ctx.fill(); }
      }
      ctx.restore();
    };
    const frame = (now) => {
      const dt = Math.min(0.05, (now - s.last) / 1000); s.last = now;
      if (!s.over) {
        const left = Math.max(0, HELLOO_PHAL_SECONDS - Math.floor((now - s.started) / 1000));
        if (left <= 0) finish("time");
        if (now >= s.spawnAt) spawn(now);
        const key = `${s.score}|${s.lives}|${left}`;
        if (key !== s.shown) { s.shown = key; setHud({ score: s.score, lives: Math.max(0, s.lives), left }); }
      }
      for (const o of s.objs) { o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.rot += o.vr * dt; }
      s.objs = s.objs.filter((o) => !o.cut && !(o.vy > 0 && o.y > H + o.r * 2));
      for (const b of s.bits) { b.vy += b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.rot += b.vr * dt; }
      s.bits = s.bits.filter((b) => b.y < H + b.r * 2 && now - b.born < 2500);
      s.trail = s.trail.filter((p) => now - p.t < 180);
      s.pops = s.pops.filter((p) => now - p.at < 700);
      ctx.clearRect(0, 0, W, H);
      if (s.flash && now - s.flash < 220) { ctx.fillStyle = "rgba(220,38,38,0.25)"; ctx.fillRect(0, 0, W, H); }
      for (const b of s.bits) drawFruit(b, true);
      for (const o of s.objs) drawFruit(o, false);
      if (s.trail.length > 1) {
        ctx.lineCap = "round"; ctx.lineJoin = "round";
        for (const [w, c] of [[14, "rgba(147,197,253,0.28)"], [5, "rgba(255,255,255,0.92)"]]) {
          ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath();
          s.trail.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y))); ctx.stroke();
        }
      }
      for (const p of s.pops) { const a = 1 - (now - p.at) / 700; ctx.globalAlpha = Math.max(0, a); ctx.fillStyle = p.color; ctx.font = "900 20px system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText(p.text, p.x, p.y - (1 - a) * 30); ctx.globalAlpha = 1; }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      cv.removeEventListener("pointerdown", down); cv.removeEventListener("pointermove", move); cv.removeEventListener("pointerup", up); cv.removeEventListener("pointercancel", up);
      window.removeEventListener("resize", size); document.removeEventListener("visibilitychange", hide);
    };
  }, [round]);
  const roundBtn = (label, onClick, testid, solid = false) => <button type="button" data-testid={testid} onClick={onClick} className="v2-tap" style={{ flex: 1, minHeight: 50, borderRadius: 999, border: solid ? "none" : "1px solid rgba(255,255,255,0.25)", background: solid ? "linear-gradient(135deg,#FB923C,#EA580C)" : "rgba(255,255,255,0.08)", color: "#fff", fontSize: 14.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{label}</button>;
  return <div data-testid="phal-kaat" role="dialog" aria-modal="true" aria-label="Phal Kaat" style={{ position: "absolute", inset: 0, zIndex: 90, background: "radial-gradient(120% 80% at 50% 0%, #1E3A8A 0%, #0F172A 70%)", overflow: "hidden", fontFamily: T.fontBody, touchAction: "none", userSelect: "none" }}><canvas ref={canvas} data-testid="phal-canvas" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", touchAction: "none" }} /><div style={{ position: "absolute", top: "calc(14px + env(safe-area-inset-top, 0px))", left: 16, right: 12, display: "flex", alignItems: "center", justifyContent: "space-between", color: "#fff", pointerEvents: "none" }}><span><span style={{ display: "block", fontSize: 11, fontWeight: 800, opacity: 0.7, letterSpacing: 0.5 }}>PHAL KAAT</span><span data-testid="phal-score" style={{ display: "block", fontSize: 34, fontWeight: 900, fontFamily: T.fontDisplay, lineHeight: 1 }}>{hud.score}</span></span><span style={{ display: "flex", alignItems: "center", gap: 10 }}><span data-testid="phal-time" style={{ padding: "6px 12px", borderRadius: 999, background: "rgba(255,255,255,0.14)", fontSize: 14, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>{`0:${String(hud.left).padStart(2, "0")}`}</span><span data-testid="phal-lives" aria-label={`${hud.lives} lives`} style={{ fontSize: 16, letterSpacing: 1 }}>{"❤️".repeat(hud.lives)}{"🤍".repeat(Math.max(0, 3 - hud.lives))}</span><button type="button" data-testid="phal-end" onClick={() => finish("ended")} aria-label="End this round" style={{ pointerEvents: "auto", width: 36, height: 36, borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.14)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}><HlGameX size={18} color="#fff" /></button></span></div>{!result ? <div style={{ position: "absolute", bottom: "calc(24px + env(safe-area-inset-bottom, 0px))", left: 0, right: 0, textAlign: "center", color: "rgba(255,255,255,0.55)", fontSize: 12, fontWeight: 700, pointerEvents: "none" }}>Swipe across the fruit · don't cut the chilli 🌶️</div> : <div data-testid="phal-result" style={{ position: "absolute", inset: 0, background: "rgba(15,23,42,0.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 22 }}><div style={{ width: "100%", maxWidth: 340, borderRadius: 26, padding: "26px 20px 18px", background: "rgba(30,41,59,0.95)", border: "1px solid rgba(255,255,255,0.1)", textAlign: "center", color: "#fff" }}><div style={{ fontSize: 13, fontWeight: 800, opacity: 0.7 }}>{result.why === "chilli" ? "Too much chilli! 🌶️" : result.why === "time" ? "Time!" : "Round over"}</div><div data-testid="phal-final" style={{ fontSize: 54, fontWeight: 900, fontFamily: T.fontDisplay, lineHeight: 1.1, marginTop: 6 }}>{result.score}</div><div style={{ fontSize: 13, fontWeight: 700, color: result.newBest ? "#FDE68A" : "rgba(255,255,255,0.6)", marginTop: 2 }}>{result.newBest ? "New best! 🎉" : `Your best: ${result.best}`}</div><div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 20 }}>{onSend ? roundBtn(sent ? "Sent to the chat ✓" : "Send to the chat: beat my score", sent ? undefined : () => { setSent(true); onSend(result.score); }, "phal-send", !sent) : null}<div style={{ display: "flex", gap: 10 }}>{roundBtn(<span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}><HlGameAgain size={16} />Play again</span>, () => setRound((n) => n + 1), "phal-again")}{roundBtn("Close", onClose, "phal-close")}</div></div></div></div>}</div>;
}
