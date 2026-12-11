// src/screens/GamesCompete.jsx
//
// Chess competitions (11 Dec 2026). The server (GLOOBAL lib/hellooCompete.js)
// owns every rule: who is paired with whom, every result, every rating.
//
//   - Rated or friendly: a one-to-one chess game counts for both players'
//     ratings only if the one who starts it says so.
//   - A chess cup in a group: anyone starts one, people join, the host
//     starts it. Swiss: every round you play someone on your score you have
//     not met, and nobody is knocked out. Each game is an ordinary chess
//     card in the group, so everyone can watch.
//   - Ratings: your number, your record, leaderboards in rings (the people
//     you chat with, a group, everyone) and your trophies.
//
// For pride only: no entry fee, no stakes, no prizes in money — ever.
import { useState as useStateH54, useEffect as useEffectH54 } from "react";

var HELLOO_CUP_ROUNDS = [3, 4, 5, 6, 7];
var HELLOO_PLACE_FILL = { 1: "#F5B700", 2: "#A8B3C4", 3: "#C7773A" };
var HELLOO_PLACE_WORD = { 1: "1st", 2: "2nd", 3: "3rd" };
var HELLOO_CUP_GRAD = "linear-gradient(135deg,#2E1065 0%,#6D28D9 55%,#DB2777 100%)";

// A trophy, gold, silver or bronze.
function HellooTrophy({ place = 1, size = 40 }) {
  const c = HELLOO_PLACE_FILL[place] || HELLOO_PLACE_FILL[1];
  return <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true"><path d="M14 8h20v8c0 7-4.5 12-10 12S14 23 14 16z" fill={c} /><path d="M14 11H7c0 6 3 9 8 9M34 11h7c0 6-3 9-8 9" stroke={c} strokeWidth="3" fill="none" strokeLinecap="round" /><rect x="21" y="27" width="6" height="7" fill={c} /><rect x="14" y="34" width="20" height="6" rx="2" fill={c} /><path d="M19 11c0 5 1 8 3 10" stroke="#fff" strokeOpacity="0.55" strokeWidth="2.4" fill="none" strokeLinecap="round" /><text x="24" y="20" textAnchor="middle" fontSize="9" fontWeight="900" fill="#fff" fontFamily="system-ui,sans-serif">{place}</text></svg>;
}

// A small line chart of the last ratings.
function HellooRatingLine({ points = [], width = 120, height = 40, color = "#fff" }) {
  const p = points.length > 1 ? points : [points[0] || 1200, points[0] || 1200];
  const lo = Math.min(...p), hi = Math.max(...p), span = Math.max(20, hi - lo);
  const xy = p.map((v, i) => [(i / (p.length - 1)) * (width - 6) + 3, height - 4 - ((v - lo) / span) * (height - 8)]);
  const d = xy.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const last = xy[xy.length - 1];
  return <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true"><path d={`${d}L${last[0]} ${height}L3 ${height}Z`} fill={color} fillOpacity="0.14" /><path d={d} stroke={color} strokeWidth="2.2" fill="none" strokeLinejoin="round" strokeLinecap="round" /><circle cx={last[0]} cy={last[1]} r="3.4" fill={color} /></svg>;
}

// ── Rated or friendly ────────────────────────────────────────────────────
function HellooChessModeSheet({ person, rating = null, onPick, onRanks, onClose }) {
  const first = hellooFirstName(person, "them");
  const opt = (rated, title, text, testid) => <button type="button" data-testid={testid} onClick={() => onPick(rated)} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", padding: "14px 14px", marginTop: 10, borderRadius: 18, border: `1.5px solid ${rated ? "#C4B5FD" : T.line}`, background: rated ? "linear-gradient(135deg,#F5F3FF,#FDF2F8)" : T.surface, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><span style={{ width: 44, height: 44, borderRadius: 14, background: rated ? HELLOO_CUP_GRAD : T.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, fontSize: 22 }}>{rated ? "📈" : "🤝"}</span><span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 15, fontWeight: 800, color: T.ink }}>{title}</span><span style={{ display: "block", fontSize: 12.5, fontWeight: 600, color: T.inkSoft, marginTop: 2, lineHeight: 1.35 }}>{text}</span></span></button>;
  return <HellooSheet label="Chess" title={`Chess with ${first}`} onClose={onClose}><div data-testid="chess-mode-sheet">{opt(false, "Friendly", "Just a game. Nobody's rating moves.", "chess-friendly")}{opt(true, "Rated", `Counts for your rating and ${first}'s. Win and climb.`, "chess-rated")}<button type="button" data-testid="chess-mode-ranks" onClick={onRanks} className="v2-tap" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", marginTop: 14, padding: "10px 14px", borderRadius: 14, border: "none", background: T.surfaceAlt, cursor: "pointer", fontFamily: T.fontBody }}><span style={{ fontSize: 13, fontWeight: 700, color: T.inkSoft }}>Your chess rating</span><span style={{ fontSize: 15, fontWeight: 900, color: T.accent }}>{rating ? `${rating.rating}${rating.settling ? "?" : ""}` : "1200?"} ›</span></button></div></HellooSheet>;
}

// ── Starting a cup ───────────────────────────────────────────────────────
function HellooCupSetupSheet({ groupName = "", count = 0, onStart, onClose }) {
  const [name, setName] = useStateH54(`${String(groupName || "Group").slice(0, 26)} cup`);
  const [rounds, setRounds] = useStateH54(count && count < 9 ? Math.max(3, Math.min(5, count % 2 ? count : count - 1)) : 5);
  const [play, setPlay] = useStateH54(true);
  const rule = (icon, text) => <div style={{ display: "flex", gap: 10, alignItems: "flex-start", fontSize: 12.5, fontWeight: 600, color: T.inkSoft, lineHeight: 1.4, marginTop: 7 }}><span style={{ width: 20, flexShrink: 0, textAlign: "center" }}>{icon}</span><span>{text}</span></div>;
  return <HellooSheet label="Start a chess cup" title="Start a chess cup" onClose={onClose}><div data-testid="cup-setup">
    <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 14, borderRadius: 20, background: HELLOO_CUP_GRAD, color: "#fff" }}><HellooTrophy size={46} /><div style={{ minWidth: 0 }}><div style={{ fontSize: 11, fontWeight: 800, opacity: 0.8, textTransform: "uppercase", letterSpacing: 0.6 }}>A tournament in this group</div><input data-testid="cup-name" value={name} maxLength={40} onChange={(e) => setName(e.target.value)} aria-label="Cup name" style={{ width: "100%", marginTop: 3, padding: "6px 10px", borderRadius: 10, border: "1px solid rgba(255,255,255,0.35)", background: "rgba(255,255,255,0.14)", color: "#fff", fontSize: 16, fontWeight: 800, fontFamily: T.fontDisplay, boxSizing: "border-box", outline: "none" }} /></div></div>
    <div style={{ fontSize: 11, fontWeight: 800, color: T.inkSoft, textTransform: "uppercase", letterSpacing: 0.5, margin: "16px 2px 8px" }}>Rounds</div>
    <div style={{ display: "flex", gap: 8 }}>{HELLOO_CUP_ROUNDS.map((r) => <button key={r} type="button" data-testid={`cup-rounds-${r}`} onClick={() => setRounds(r)} className="v2-tap" style={{ flex: 1, minHeight: 44, borderRadius: 14, border: `1.5px solid ${rounds === r ? T.accent : T.line}`, background: rounds === r ? T.accentSoft : T.surface, color: rounds === r ? T.accent : T.ink, fontSize: 16, fontWeight: 900, cursor: "pointer", fontFamily: T.fontBody }}>{r}</button>)}</div>
    <div style={{ fontSize: 11.5, fontWeight: 600, color: T.inkFaint, margin: "6px 2px 0" }}>Good for up to {Math.pow(2, rounds)} players. Fewer players, fewer rounds: nobody meets anyone twice.</div>
    <button type="button" data-testid="cup-play" onClick={() => setPlay(!play)} className="v2-tap" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", marginTop: 14, padding: "12px 14px", borderRadius: 14, border: `1px solid ${T.line}`, background: T.surface, cursor: "pointer", fontFamily: T.fontBody }}><span style={{ fontSize: 14, fontWeight: 800, color: T.ink }}>I'm playing too</span><span style={{ width: 44, height: 26, borderRadius: 99, background: play ? T.accent : T.line, position: "relative", transition: "background .15s" }}><span style={{ position: "absolute", top: 3, left: play ? 21 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left .15s" }} /></span></button>
    <div style={{ marginTop: 14, padding: "10px 14px 12px", borderRadius: 16, background: T.surfaceAlt }}>
      {rule("♟", "Swiss: every round you play someone on your score. Nobody is knocked out.")}
      {rule("½", "A win is 1 point, a draw ½. An odd one out sits a round and gets 1.")}
      {rule("📈", "Every game counts for your chess rating.")}
      {rule("🏆", "Trophies for the top three. For pride: no entry fee, no prizes.")}
    </div>
    <div style={{ display: "flex", marginTop: 14 }}>{hellooBigButton("Post the cup to the group", () => onStart({ name: name.trim() || "Chess cup", rounds, play }), "cup-create")}</div>
  </div></HellooSheet>;
}

// ── A cup, as this phone sees it ─────────────────────────────────────────
function hellooCupName(m, id, full = false) {
  if (!id) return "Bye";
  const n = m && m.names && m.names[id];
  return n ? (full ? n : String(n).split(" ")[0]) : "Player";
}
function hellooCupMyPair(m) {
  const g = (m && m.game) || {};
  const me = m && m.meId;
  const now = (g.pairs || [])[(g.round || 0) - 1] || [];
  return now.find((p) => p.w === me || p.b === me) || null;
}
function hellooCupState(m) {
  const g = (m && m.game) || {};
  const me = m && m.meId;
  const inIt = (g.table || []).some((p) => p.id === me);
  const host = g.host === me;
  if (!g.status) return "starting";
  if (g.status === "waiting") return !inIt ? "can-join" : host ? ((g.table || []).length >= 3 ? "can-start" : "need-more") : "joined";
  if (g.status === "over") return !g.winner ? "off" : g.winner === me ? "champion" : "over";
  const pair = hellooCupMyPair(m);
  if (pair && pair.r === "bye") return "bye";
  if (pair && !pair.r) return "your-game";
  return inIt ? "between" : "watching";
}
function hellooCupLine(m, state) {
  const g = (m && m.game) || {};
  const n = (g.table || []).length;
  const pair = hellooCupMyPair(m);
  const opp = pair ? (pair.w === m.meId ? pair.b : pair.w) : "";
  const top = (g.standings || [])[0];
  return {
    "can-join": `${n} in · join in`, joined: `You're in · ${n} playing`, "need-more": `${n} in · needs 3 to start`, "can-start": `${n} in · start when ready`,
    "your-game": `Round ${g.round}: you vs ${hellooCupName(m, opp)}`, bye: `Round ${g.round}: you sit this one out (+1)`,
    between: `Round ${g.round} of ${g.rounds} · waiting for the others`, watching: `Round ${g.round} of ${g.rounds}${top ? ` · ${hellooCupName(m, top.id)} leads` : ""}`,
    champion: "You won the cup 🏆", over: `${hellooCupName(m, g.winner)} won the cup`, off: "Called off", starting: "Sending…",
  }[state] || "";
}
function hellooResultFor(p, id) {
  if (p.r === "bye") return "bye";
  if (!p.r) return "";
  if (p.r === "d" || p.r === "x") return "draw";
  const whiteWon = p.r === "1-0";
  return (p.w === id) === whiteWon ? "win" : "loss";
}
var HELLOO_RESULT_DOT = { win: ["#059669", "W"], loss: ["#E11D48", "L"], draw: ["#94A3B8", "D"], bye: ["#7C3AED", "B"] };
function hellooScore(n) { const whole = Math.floor(n); const half = n - whole >= 0.5; return whole === 0 && half ? "½" : `${whole}${half ? "½" : ""}`; }

function HellooCupCard({ m }) {
  const g = m.game || {};
  const state = hellooCupState(m);
  const pair = hellooCupMyPair(m);
  const lineColor = ["can-join", "can-start", "your-game", "champion"].includes(state) ? "#059669" : T.inkSoft;
  const act = m.onAct;
  const btn = state === "can-join" ? hellooCardButton("Join", true, act ? () => act({ action: "join" }) : null, "cup-card-join")
    : state === "can-start" ? hellooCardButton("Start", true, act ? () => act({ action: "start" }) : null, "cup-card-start")
    : state === "your-game" ? hellooCardButton("Play", true, m.onOpenGame ? () => m.onOpenGame(pair.m) : null, "cup-card-game")
    : hellooCardButton("Open", false, m.onPlay, "cup-card-open");
  const sub = g.status === "waiting" ? `${(g.table || []).length} players · ${g.rounds} rounds` : g.status === "over" ? (g.winner ? `${g.rounds} rounds · ${(g.table || []).length} players` : "Called off") : `Round ${g.round} of ${g.rounds}`;
  const podium = g.status === "over" && g.winner ? (g.standings || []).slice(0, 3) : [];
  const top = <button type="button" onClick={m.onPlay} disabled={!m.onPlay} aria-label="Open the cup" style={{ display: "block", width: "100%", padding: "12px 12px 10px", border: "none", background: HELLOO_CUP_GRAD, cursor: m.onPlay ? "pointer" : "default", textAlign: "left", color: "#fff", fontFamily: T.fontBody }}><span style={{ display: "flex", alignItems: "center", gap: 10 }}><HellooTrophy size={40} /><span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 10.5, fontWeight: 800, opacity: 0.8, textTransform: "uppercase", letterSpacing: 0.6 }}>Chess cup</span><span style={{ display: "block", fontSize: 16, fontWeight: 900, fontFamily: T.fontDisplay, lineHeight: 1.15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name || "Chess cup"}</span><span style={{ display: "block", fontSize: 11.5, fontWeight: 700, opacity: 0.85 }}>{sub}</span></span></span>{podium.length ? <span style={{ display: "flex", gap: 6, marginTop: 9 }}>{podium.map((s) => <span key={s.id} style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 4, padding: "4px 6px", borderRadius: 10, background: "rgba(255,255,255,0.14)", fontSize: 11, fontWeight: 800 }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: HELLOO_PLACE_FILL[s.place], flexShrink: 0 }} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hellooCupName(m, s.id)}</span></span>)}</span> : g.status === "playing" ? <span style={{ display: "flex", height: 5, borderRadius: 99, background: "rgba(255,255,255,0.2)", marginTop: 10, overflow: "hidden" }}><span style={{ width: `${Math.round(((g.round - 1) + ((g.pairs || [])[g.round - 1] || []).filter((p) => p.r).length / Math.max(1, ((g.pairs || [])[g.round - 1] || []).length)) / Math.max(1, g.rounds) * 100)}%`, background: "#FDE68A", borderRadius: 99 }} /></span> : null}</button>;
  return hellooCardShell("cup-card", state, top, state === "your-game" ? "Your game is ready" : state === "champion" ? "Champion" : "Chess cup", hellooCupLine(m, state), lineColor, btn);
}

// The whole cup: who is in, the table, every round's boards.
function HellooCupSheet({ m, games = {}, onAct, onOpenGame, onRanks, onClose, busy = false, error = "" }) {
  const g = (m && m.game) || {};
  const state = hellooCupState(m);
  const me = m.meId;
  const host = g.host === me;
  const [tab, setTab] = useStateH54(g.status === "playing" ? `r${g.round}` : "table");
  const [confirm, setConfirm] = useStateH54("");
  useEffectH54(() => { if (g.status === "playing") setTab(`r${g.round}`); else if (g.status === "over") setTab("table"); }, [g.round, g.status]);
  // Keep the chosen tab in view when the row scrolls sideways.
  useEffectH54(() => { const el = typeof document !== "undefined" && document.querySelector(`[data-testid=cup-tab-${tab === "table" ? "table" : tab}]`); if (el && el.scrollIntoView) el.scrollIntoView({ block: "nearest", inline: "nearest" }); }, [tab]);
  const pair = hellooCupMyPair(m);
  const n = (g.table || []).length;
  const box = { borderRadius: 18, background: T.surface, boxShadow: T.shadowCard, overflow: "hidden" };
  const pill = (label, on, onClick, testid) => <button key={testid} type="button" data-testid={testid} onClick={onClick} className="v2-tap" style={{ flexShrink: 0, padding: "7px 13px", borderRadius: 999, border: "none", background: on ? T.ink : T.surfaceAlt, color: on ? "#fff" : T.inkSoft, fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{label}</button>;
  const avatar = (id, size = 30) => <HellooAvatar person={{ id, name: hellooCupName(m, id, true) }} size={size} flag={false} />;

  const hero = <div style={{ position: "relative", padding: "16px 16px 14px", borderRadius: 22, background: HELLOO_CUP_GRAD, color: "#fff", overflow: "hidden" }}><div style={{ position: "absolute", right: -18, top: -18, fontSize: 120, opacity: 0.08, lineHeight: 1 }}>♚</div><div style={{ display: "flex", alignItems: "center", gap: 12 }}><HellooTrophy size={52} /><div style={{ minWidth: 0 }}><div data-testid="cup-title" style={{ fontSize: 20, fontWeight: 900, fontFamily: T.fontDisplay, lineHeight: 1.15, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{g.name}</div><div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.85, marginTop: 2 }}>Swiss · {g.rounds} rounds · {n} players · rated</div></div></div>{g.status === "playing" ? <div style={{ display: "flex", gap: 4, marginTop: 12 }}>{Array.from({ length: g.rounds }, (_, i) => <span key={i} style={{ flex: 1, height: 6, borderRadius: 99, background: i < g.round - 1 ? "#FDE68A" : i === g.round - 1 ? "rgba(253,230,138,0.55)" : "rgba(255,255,255,0.2)" }} />)}</div> : null}<div data-testid="cup-say" style={{ marginTop: 10, fontSize: 13.5, fontWeight: 800 }}>{hellooCupLine(m, state)}</div></div>;

  const yourGame = state === "your-game" && pair ? (() => {
    const gm = games[pair.m];
    const white = pair.w === me;
    const opp = white ? pair.b : pair.w;
    const turn = gm && gm.game && gm.game.turn ? (gm.game.turn === (white ? "x" : "o") ? "Your move" : `${hellooCupName(m, opp)} to move`) : "Starting";
    return <button type="button" data-testid="cup-your-game" onClick={() => onOpenGame(pair.m)} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", marginTop: 12, padding: 12, borderRadius: 18, border: "2px solid #A78BFA", background: "#F5F3FF", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}>{gm && gm.game && gm.game.board ? <span style={{ flexShrink: 0, pointerEvents: "none" }}><HellooChessBoard g={gm.game} size={64} flip={!white} /></span> : <span style={{ fontSize: 34 }}>♞</span>}<span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 11, fontWeight: 800, color: T.accent, textTransform: "uppercase", letterSpacing: 0.5 }}>Round {g.round} · your game</span><span style={{ display: "block", fontSize: 15, fontWeight: 900, color: T.ink, marginTop: 1 }}>You ({white ? "White" : "Black"}) vs {hellooCupName(m, opp)}</span><span style={{ display: "block", fontSize: 12.5, fontWeight: 700, color: turn === "Your move" ? "#059669" : T.inkSoft }}>{turn}</span></span><span style={{ padding: "8px 14px", borderRadius: 999, background: T.gradButton, color: "#fff", fontSize: 13, fontWeight: 800 }}>Play</span></button>;
  })() : null;

  const lobby = g.status === "waiting" ? <div style={{ marginTop: 12 }}><div style={{ fontSize: 11, fontWeight: 800, color: T.inkSoft, textTransform: "uppercase", letterSpacing: 0.5, margin: "4px 2px 8px" }}>{n} {n === 1 ? "player" : "players"} in</div><div data-testid="cup-players" style={Object.assign({}, box, { padding: 12, display: "flex", flexWrap: "wrap", gap: 8 })}>{(g.table || []).map((p) => <span key={p.id} style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "4px 10px 4px 4px", borderRadius: 999, background: p.id === me ? T.accentSoft : T.surfaceAlt, fontSize: 13, fontWeight: 800, color: T.ink }}>{avatar(p.id, 26)}{hellooCupName(m, p.id)}{p.id === g.host ? <span style={{ fontSize: 10, fontWeight: 800, color: T.accent }}>HOST</span> : null}</span>)}{!n ? <span style={{ fontSize: 13, color: T.inkSoft }}>Nobody yet.</span> : null}</div><div style={{ fontSize: 12, fontWeight: 600, color: T.inkFaint, margin: "8px 2px 0", lineHeight: 1.4 }}>{host ? "Start when everyone's in. Up to 64 players." : "The host starts it when everyone's in."} Pairings come by rating: the top half meets the bottom half in round 1.</div></div> : null;

  const results = (id) => (g.pairs || []).map((r, i) => { const p = r.find((x) => x.w === id || x.b === id); return p ? hellooResultFor(p, id) : i < g.round ? "" : null; });
  const table = <div data-testid="cup-table" style={Object.assign({}, box, { marginTop: 12 })}>{g.status === "over" && g.winner ? <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "center", gap: 10, padding: "16px 10px 12px", background: "linear-gradient(180deg,#FFFBEB,#fff)" }}>{[1, 0, 2].map((k) => { const s = (g.standings || [])[k]; if (!s) return <span key={k} style={{ flex: 1 }} />; const h = [84, 62, 48][k]; return <div key={s.id} data-testid={`cup-podium-${s.place}`} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center" }}><HellooTrophy place={s.place} size={s.place === 1 ? 44 : 34} /><div style={{ fontSize: 13, fontWeight: 900, color: T.ink, marginTop: 3, maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hellooCupName(m, s.id)}</div><div style={{ fontSize: 11.5, fontWeight: 800, color: T.inkSoft }}>{hellooScore(s.points)} pts</div><div style={{ width: "100%", height: h, marginTop: 5, borderRadius: "10px 10px 0 0", background: HELLOO_PLACE_FILL[s.place], opacity: 0.85, display: "flex", alignItems: "flex-start", justifyContent: "center", paddingTop: 6, color: "#fff", fontSize: 18, fontWeight: 900 }}>{s.place}</div></div>; })}</div> : null}<div style={{ display: "flex", padding: "9px 12px", fontSize: 10.5, fontWeight: 800, color: T.inkFaint, textTransform: "uppercase", letterSpacing: 0.4, borderBottom: `1px solid ${T.line}` }}><span style={{ width: 26 }}>#</span><span style={{ flex: 1 }}>Player</span><span style={{ width: 22 * Math.min(g.rounds, 7) + 6, textAlign: "center" }}>Rounds</span><span style={{ width: 36, textAlign: "right" }}>Pts</span></div>{(g.standings || []).map((s) => <div key={s.id} data-testid={`cup-row-${s.place}`} style={{ display: "flex", alignItems: "center", padding: "8px 12px", background: s.id === me ? "#F5F3FF" : "transparent", borderBottom: `1px solid ${T.line}` }}><span style={{ width: 26, fontSize: 13, fontWeight: 900, color: HELLOO_PLACE_FILL[s.place] || T.inkSoft }}>{s.place}</span><span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 8 }}>{avatar(s.id, 26)}<span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 13.5, fontWeight: 800, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hellooCupName(m, s.id)}</span><span style={{ display: "block", fontSize: 10.5, fontWeight: 700, color: T.inkFaint }}>{s.seed || ""}{s.seed ? " · " : ""}tie-break {hellooScore(s.buchholz)}</span></span></span><span style={{ display: "flex", gap: 3, width: 22 * Math.min(g.rounds, 7) + 6, justifyContent: "center" }}>{results(s.id).slice(0, 7).map((r, i) => r === null ? <span key={i} style={{ width: 19, height: 19, borderRadius: 6, border: `1.5px dashed ${T.line}` }} /> : <span key={i} style={{ width: 19, height: 19, borderRadius: 6, background: r ? HELLOO_RESULT_DOT[r][0] : T.surfaceAlt, color: "#fff", fontSize: 10, fontWeight: 900, display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{r ? HELLOO_RESULT_DOT[r][1] : "·"}</span>)}</span><span style={{ width: 36, textAlign: "right", fontSize: 15, fontWeight: 900, color: T.ink }}>{hellooScore(s.points)}</span></div>)}</div>;

  const roundNo = tab[0] === "r" ? Number(tab.slice(1)) : 0;
  const boards = roundNo ? <div data-testid={`cup-round-${roundNo}`} style={Object.assign({}, box, { marginTop: 12 })}>{((g.pairs || [])[roundNo - 1] || []).map((p, i) => {
    const gm = games[p.m];
    const live = !p.r && gm && gm.game;
    const status = p.r === "bye" ? "sits out · +1" : p.r === "x" ? "closed · ½–½" : p.r === "d" ? "½–½" : p.r === "1-0" ? "1–0" : p.r === "0-1" ? "0–1" : live ? `move ${Math.floor((live.moves || 0) / 2) + 1}` : "playing";
    const mine = p.w === me || p.b === me;
    const name = (id, white) => <span style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 6, justifyContent: white ? "flex-start" : "flex-end", fontSize: 13.5, fontWeight: (p.r === "1-0" && white) || (p.r === "0-1" && !white) ? 900 : 700, color: T.ink }}>{white ? <span style={{ width: 11, height: 11, borderRadius: 3, background: "#fff", border: "1.5px solid #1F1535", flexShrink: 0 }} /> : null}<span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{hellooCupName(m, id)}</span>{!white && id ? <span style={{ width: 11, height: 11, borderRadius: 3, background: "#1F1535", flexShrink: 0 }} /> : null}</span>;
    return <button key={i} type="button" data-testid={`cup-board-${roundNo}-${i + 1}`} disabled={!p.m} onClick={() => p.m && onOpenGame(p.m)} style={{ display: "flex", alignItems: "center", gap: 8, width: "100%", padding: "11px 12px", border: "none", borderBottom: `1px solid ${T.line}`, background: mine ? "#F5F3FF" : "transparent", cursor: p.m ? "pointer" : "default", textAlign: "left", fontFamily: T.fontBody }}><span style={{ width: 18, fontSize: 11, fontWeight: 900, color: T.inkFaint }}>{p.r === "bye" ? "–" : i + 1}</span>{name(p.w, true)}<span style={{ flexShrink: 0, minWidth: 64, textAlign: "center", padding: "3px 8px", borderRadius: 999, background: p.r ? T.surfaceAlt : "#DCFCE7", color: p.r ? T.ink : "#047857", fontSize: 11.5, fontWeight: 900 }}>{status}</span>{p.r === "bye" ? <span style={{ flex: 1 }} /> : name(p.b, false)}</button>;
  })}</div> : null;

  const tabs = g.status !== "waiting" ? <div style={{ display: "flex", gap: 6, marginTop: 14, overflowX: "auto", paddingBottom: 2 }}>{pill(g.status === "over" ? "Final table" : "Table", tab === "table", () => setTab("table"), "cup-tab-table")}{(g.pairs || []).map((_, i) => pill(`Round ${i + 1}`, tab === `r${i + 1}`, () => setTab(`r${i + 1}`), `cup-tab-r${i + 1}`))}</div> : null;

  let buttons = null;
  if (state === "can-join") buttons = hellooBigButton("Join the cup", () => onAct({ action: "join" }), "cup-join", busy);
  else if (state === "can-start") buttons = hellooBigButton(`Start · ${n} players`, () => onAct({ action: "start" }), "cup-start", busy);
  else if (g.status === "waiting" && (g.table || []).some((p) => p.id === me) && !host) buttons = hellooBigButton("Leave", () => onAct({ action: "leave" }), "cup-leave", busy);
  const hostTools = host && (g.status === "waiting" || g.status === "playing") ? <div style={{ marginTop: 12, padding: "10px 12px", borderRadius: 16, border: `1px dashed ${T.line}` }}><div style={{ fontSize: 11, fontWeight: 800, color: T.inkSoft, textTransform: "uppercase", letterSpacing: 0.5 }}>Host</div>{confirm ? <div style={{ marginTop: 6 }}><div style={{ fontSize: 12.5, fontWeight: 600, color: T.inkSoft, lineHeight: 1.4 }}>{confirm === "close" ? "Games still going this round end as a draw (½ each, not rated), and the next round is paired." : "The cup is called off for everyone."}</div><div style={{ display: "flex", gap: 8, marginTop: 8 }}><HellooSecondary onClick={() => setConfirm("")}>Not now</HellooSecondary><HellooPrimary color={T.negative} onClick={() => { onAct({ action: confirm }); setConfirm(""); }}>{confirm === "close" ? "Close round" : "Call off"}</HellooPrimary></div></div> : <div style={{ display: "flex", gap: 8, marginTop: 6 }}>{g.status === "playing" ? <button type="button" data-testid="cup-close" onClick={() => setConfirm("close")} className="v2-tap" style={{ flex: 1, minHeight: 40, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, color: T.ink, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Close round {g.round}</button> : <button type="button" data-testid="cup-end" onClick={() => setConfirm("end")} className="v2-tap" style={{ flex: 1, minHeight: 40, borderRadius: 999, border: `1px solid ${T.line}`, background: T.surface, color: T.negative, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Call off</button>}</div>}</div> : null;

  return <HellooSheet full zIndex={72} label="Chess cup" title="Chess cup" onClose={onClose}><div data-testid="cup-sheet" data-state={state}>
    {hero}{yourGame}{lobby}{tabs}{tab === "table" && g.status !== "waiting" ? table : boards}
    {error ? <div role="alert" data-testid="cup-error" style={{ textAlign: "center", marginTop: 10, fontSize: 12.5, fontWeight: 700, color: T.negative }}>{error}</div> : null}
    {buttons ? <div style={{ display: "flex", marginTop: 14 }}>{buttons}</div> : null}
    {hostTools}
    <button type="button" data-testid="cup-ranks" onClick={onRanks} className="v2-tap" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, width: "100%", marginTop: 14, minHeight: 42, borderRadius: 999, border: "none", background: T.surfaceAlt, color: T.accent, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>📈 Chess ratings</button>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 10, fontSize: 11.5, fontWeight: 700, color: T.inkFaint }}><HlShield size={13} color={T.inkFaint} />For pride: ratings and trophies. No fee, no prizes.</div>
  </div></HellooSheet>;
}

// ── Ratings ──────────────────────────────────────────────────────────────
function HellooChessRanksScreen({ group = null, onClose }) {
  const [me, setMe] = useStateH54(null);
  const [ring, setRing] = useStateH54(group ? "group" : "friends");
  const [board, setBoard] = useStateH54(null);
  const [err, setErr] = useStateH54("");
  useEffectH54(() => { hellooApi.compete().then((r) => setMe(r.chess)).catch((e) => setErr(e.message || "Couldn't load your rating")); }, []);
  useEffectH54(() => { setBoard(null); hellooApi.competeBoard(ring, group && group.id).then((r) => setBoard(r)).catch((e) => setErr(e.message || "Couldn't load the board")); }, [ring]);
  const r = me || { rating: 1200, games: 0, wins: 0, losses: 0, draws: 0, peak: 1200, recent: [], trophies: [], settling: true, place: 0, players: 0 };
  const stat = (label, v, testid) => <span data-testid={testid} style={{ flex: 1, minWidth: 0, textAlign: "center", padding: "7px 2px", borderRadius: 12, background: "rgba(255,255,255,0.13)" }}><span style={{ display: "block", fontSize: 17, fontWeight: 900 }}>{v}</span><span style={{ display: "block", fontSize: 10.5, fontWeight: 700, opacity: 0.8 }}>{label}</span></span>;
  const rings = [["friends", "Friends"]].concat(group ? [["group", String(group.name || "This group").slice(0, 18)]] : []).concat([["everyone", "Everyone"]]);
  return <HellooSheet full zIndex={76} label="Chess ratings" title="Chess ratings" onClose={onClose}><div data-testid="ranks-screen">
    <div style={{ position: "relative", padding: 16, borderRadius: 22, background: HELLOO_CUP_GRAD, color: "#fff", overflow: "hidden" }}><div style={{ position: "absolute", right: -10, bottom: -30, fontSize: 130, opacity: 0.07, lineHeight: 1 }}>♞</div>
      <div style={{ display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 10 }}><div><div style={{ fontSize: 11.5, fontWeight: 800, opacity: 0.8, textTransform: "uppercase", letterSpacing: 0.6 }}>Your chess rating</div><div data-testid="ranks-rating" style={{ fontSize: 46, fontWeight: 900, fontFamily: T.fontDisplay, lineHeight: 1 }}>{me ? r.rating : "…"}{r.settling && me ? <span style={{ fontSize: 22, opacity: 0.7 }}>?</span> : null}</div><div style={{ fontSize: 12.5, fontWeight: 700, opacity: 0.88, marginTop: 4 }}>{!me ? "" : r.settling ? `Settling: ${Math.max(0, 5 - r.games)} more rated ${5 - r.games === 1 ? "game" : "games"}` : r.place ? `#${r.place} of ${r.players} on Helloo · best ${r.peak}` : `Best ${r.peak}`}</div></div><HellooRatingLine points={r.recent.length ? [1200].concat(r.recent) : [1200]} width={112} height={50} color="#FDE68A" /></div>
      <div style={{ display: "flex", gap: 6, marginTop: 14 }}>{stat("played", r.games, "ranks-games")}{stat("won", r.wins, "ranks-wins")}{stat("drawn", r.draws, "ranks-draws")}{stat("lost", r.losses, "ranks-losses")}</div>
    </div>
    {r.trophies.length ? <div style={{ marginTop: 16 }}><div style={{ fontSize: 11, fontWeight: 800, color: T.inkSoft, textTransform: "uppercase", letterSpacing: 0.5, margin: "0 2px 8px" }}>Trophies</div><div data-testid="ranks-trophies" style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>{r.trophies.map((t, i) => <div key={i} style={{ flexShrink: 0, width: 112, padding: "10px 8px", borderRadius: 16, background: T.surface, boxShadow: T.shadowCard, textAlign: "center" }}><HellooTrophy place={t.place} size={38} /><div style={{ fontSize: 12.5, fontWeight: 900, color: T.ink, marginTop: 4, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.name}</div><div style={{ fontSize: 11, fontWeight: 700, color: T.inkSoft }}>{HELLOO_PLACE_WORD[t.place] || `#${t.place}`} of {t.players}</div></div>)}</div></div> : null}
    <div style={{ display: "flex", gap: 6, marginTop: 16, overflowX: "auto" }}>{rings.map(([k, label]) => <button key={k} type="button" data-testid={`ranks-ring-${k}`} onClick={() => setRing(k)} className="v2-tap" style={{ flexShrink: 0, padding: "8px 14px", borderRadius: 999, border: "none", background: ring === k ? T.ink : T.surfaceAlt, color: ring === k ? "#fff" : T.inkSoft, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{label}</button>)}</div>
    <div data-testid="ranks-board" style={{ marginTop: 10, borderRadius: 18, background: T.surface, boxShadow: T.shadowCard, overflow: "hidden" }}>{!board ? <div style={{ padding: 24, textAlign: "center", fontSize: 13, color: T.inkSoft }}>{err || "Loading…"}</div> : board.people.length === 0 ? <div style={{ padding: 24, textAlign: "center", fontSize: 13, color: T.inkSoft }}>Nobody has played a rated game yet. Be the first.</div> : board.people.map((p) => <div key={p.accountId} data-testid={`ranks-row-${p.place}`} data-me={p.me ? "1" : "0"} style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderBottom: `1px solid ${T.line}`, background: p.me ? "#F5F3FF" : "transparent" }}><span style={{ width: 24, textAlign: "center", fontSize: 13.5, fontWeight: 900, color: HELLOO_PLACE_FILL[p.place] || T.inkFaint }}>{p.place}</span><HellooAvatar person={{ id: p.accountId, name: p.name, emoji: p.emoji }} size={34} flag={false} /><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 800, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.me ? "You" : p.name || "Helloo player"}{p.trophies ? <span style={{ marginLeft: 6, fontSize: 12 }}>{"🏆".repeat(Math.min(3, p.trophies))}</span> : null}</span><span style={{ display: "block", fontSize: 11.5, fontWeight: 700, color: T.inkFaint }}>{p.games ? `${p.games} ${p.games === 1 ? "game" : "games"} · ${p.wins} won` : "No rated games yet"}</span></span><span style={{ fontSize: 17, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay }}>{p.rating}{p.games < 5 ? <span style={{ fontSize: 12, color: T.inkFaint }}>?</span> : null}</span></div>)}{board && ring === "everyone" && board.place > board.people.length ? <div data-testid="ranks-my-place" style={{ padding: "10px 12px", fontSize: 12.5, fontWeight: 800, color: T.accent, textAlign: "center" }}>You are #{board.place}</div> : null}</div>
    <div style={{ fontSize: 11.5, fontWeight: 600, color: T.inkFaint, textAlign: "center", margin: "12px 8px 0", lineHeight: 1.45 }}>Everyone starts at 1200. Rated games and cup games move it: beat someone stronger, climb more. "?" means still settling.</div>
    <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 8, fontSize: 11.5, fontWeight: 700, color: T.inkFaint }}><HlShield size={13} color={T.inkFaint} />For pride only. No money, ever.</div>
  </div></HellooSheet>;
}
