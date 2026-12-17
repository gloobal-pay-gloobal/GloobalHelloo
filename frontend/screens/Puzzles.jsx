// screens/Puzzles.jsx — the four daily puzzles, played alone (17 Dec 2026).
//
//   Taara     one star in every row, column and colour; stars never touch.
//   Din Raat  suns and moons, three of each a line, never three the same.
//   Dhaaga    one thread through every square, numbers in order.
//   Sudoku 6  1 to 6 in every row, column and box.
//
// The server makes each day's puzzle (lib/hellooPuzzles.js), keeps the
// answer, checks the finished grid and keeps the time. Progress stays on
// this phone until it is solved, so closing the screen loses nothing.
// Just for fun: no money, no prizes.
import { useState as useStateH55, useEffect as useEffectH55, useRef as useRefH55 } from "react";

var HELLOO_PUZZLES = [
  { kind: "taara", name: "Taara", line: "One star in every row, column and colour", how: "Tap once for ×, twice for a star. Stars never touch, not even at a corner." },
  { kind: "dinraat", name: "Din Raat", line: "Three suns and three moons in every line", how: "Tap for a sun, again for a moon. Never three the same in a row. = means the same, × means different." },
  { kind: "dhaaga", name: "Dhaaga", line: "One thread through every square", how: "Start at 1 and drag through every square, passing the numbers in order. Walls cannot be crossed." },
  { kind: "sudoku6", name: "Sudoku 6", line: "1 to 6 in every row, column and box", how: "Pick a square, then a number. Each row, column and box holds 1 to 6 once." },
];
var HELLOO_PUZZLE_COLORS = ["#FDE68A", "#BFDBFE", "#FBCFE8", "#BBF7D0", "#DDD6FE", "#FED7AA", "#A5F3FC", "#E5E7EB", "#FECACA", "#D9F99D"];

function hellooPuzzleArt(kind, size = 54) {
  const s = size;
  if (kind === "taara") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#FEF3C7" /><rect x="11" y="11" width="16" height="16" fill="#FDE68A" /><rect x="27" y="11" width="16" height="16" fill="#BFDBFE" /><rect x="11" y="27" width="16" height="16" fill="#FBCFE8" /><rect x="27" y="27" width="16" height="16" fill="#BBF7D0" /><rect x="11" y="11" width="32" height="32" fill="none" stroke="#92400E" strokeWidth="1.6" /><path d="M35 14l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#D97706" /><path d="M19 30l1.9 3.9 4.3.6-3.1 3 .7 4.3-3.8-2-3.8 2 .7-4.3-3.1-3 4.3-.6z" fill="#D97706" /></svg>;
  if (kind === "dinraat") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#E0E7FF" /><rect x="11" y="11" width="32" height="32" rx="3" fill="#fff" stroke="#3730A3" strokeWidth="1.4" /><path d="M27 11v32M11 27h32" stroke="#C7D2FE" strokeWidth="1.2" /><circle cx="19" cy="19" r="4.5" fill="#F59E0B" /><circle cx="35" cy="35" r="4.5" fill="#F59E0B" /><path d="M37 15a5 5 0 1 0 0 8 4 4 0 1 1 0-8z" fill="#4338CA" /><path d="M21 31a5 5 0 1 0 0 8 4 4 0 1 1 0-8z" fill="#4338CA" /></svg>;
  if (kind === "dhaaga") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#FFE4E6" /><path d="M15 15 H39 V27 H15 V39 H39" stroke="#E11D48" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" /><circle cx="15" cy="15" r="5.5" fill="#1F1535" /><text x="15" y="18" fontSize="7.5" fontWeight="800" textAnchor="middle" fill="#fff">1</text><circle cx="39" cy="39" r="5.5" fill="#1F1535" /><text x="39" y="42" fontSize="7.5" fontWeight="800" textAnchor="middle" fill="#fff">2</text></svg>;
  if (kind === "sudoku6") return <svg width={s} height={s} viewBox="0 0 54 54" aria-hidden="true"><rect width="54" height="54" rx="16" fill="#DCFCE7" /><rect x="11" y="11" width="32" height="32" rx="3" fill="#fff" stroke="#15803D" strokeWidth="1.6" /><path d="M27 11v32M11 21.7h32M11 32.3h32" stroke="#15803D" strokeWidth="1.2" /><text x="19" y="19.6" fontSize="8" textAnchor="middle" fill="#14532D" fontWeight="800">6</text><text x="35" y="30.2" fontSize="8" textAnchor="middle" fill="#14532D" fontWeight="800">2</text><text x="19" y="40.8" fontSize="8" textAnchor="middle" fill="#14532D" fontWeight="800">4</text></svg>;
  return null;
}

// Progress kept on this phone, per puzzle and day.
function hellooPuzzleSaved(kind, day) { try { return JSON.parse(localStorage.getItem(`helloo.puzzle.${kind}.${day}`) || "null"); } catch (e) { return null; } }
function hellooPuzzleSave(kind, day, v) { try { if (v == null) localStorage.removeItem(`helloo.puzzle.${kind}.${day}`); else localStorage.setItem(`helloo.puzzle.${kind}.${day}`, JSON.stringify(v)); } catch (e) { /* this phone keeps nothing */ } }

// ── Rule checks on this phone (the server checks the answer itself) ───────
function hellooTaaraBad(n, regions, marks) {
  const bad = new Set();
  const stars = []; for (let i = 0; i < n * n; i++) if (marks[i] === 2) stars.push(i);
  for (let a = 0; a < stars.length; a++) for (let b = a + 1; b < stars.length; b++) {
    const i = stars[a], j = stars[b], ri = Math.floor(i / n), ci = i % n, rj = Math.floor(j / n), cj = j % n;
    if (ri === rj || ci === cj || regions[i] === regions[j] || (Math.abs(ri - rj) <= 1 && Math.abs(ci - cj) <= 1)) { bad.add(i); bad.add(j); }
  }
  return { bad, stars };
}
function hellooDinRaatBad(n, grid, marks) {
  const bad = new Set();
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
    const i = r * n + c, v = grid[i];
    if (!v) continue;
    if (c >= 2 && grid[i - 1] === v && grid[i - 2] === v) [i, i - 1, i - 2].forEach((x) => bad.add(x));
    if (r >= 2 && grid[i - n] === v && grid[i - 2 * n] === v) [i, i - n, i - 2 * n].forEach((x) => bad.add(x));
  }
  for (let k = 0; k < n; k++) for (const v of [1, 2]) {
    const row = [...Array(n).keys()].map((c) => k * n + c), col = [...Array(n).keys()].map((r) => r * n + k);
    if (row.filter((i) => grid[i] === v).length > n / 2) row.filter((i) => grid[i] === v).forEach((i) => bad.add(i));
    if (col.filter((i) => grid[i] === v).length > n / 2) col.filter((i) => grid[i] === v).forEach((i) => bad.add(i));
  }
  for (const m of marks) if (grid[m.a] && grid[m.b] && (m.k === "=" ? grid[m.a] !== grid[m.b] : grid[m.a] === grid[m.b])) { bad.add(m.a); bad.add(m.b); }
  return bad;
}
function hellooSudoku6Bad(grid) {
  const bad = new Set();
  for (let i = 0; i < 36; i++) for (let j = i + 1; j < 36; j++) {
    if (!grid[i] || grid[i] !== grid[j]) continue;
    const ri = Math.floor(i / 6), ci = i % 6, rj = Math.floor(j / 6), cj = j % 6;
    if (ri === rj || ci === cj || (Math.floor(ri / 2) === Math.floor(rj / 2) && Math.floor(ci / 3) === Math.floor(cj / 3))) { bad.add(i); bad.add(j); }
  }
  return bad;
}

// ── One puzzle ───────────────────────────────────────────────────────────
function HellooPuzzleScreen({ kind, onClose, onShare }) {
  useHellooBackLayer(true, onClose);
  const info = HELLOO_PUZZLES.find((p) => p.kind === kind) || HELLOO_PUZZLES[0];
  const [p, setP] = useStateH55(null);
  const [err, setErr] = useStateH55("");
  const [state, setState] = useStateH55(null); // this kind's own marks
  const [sel, setSel] = useStateH55(-1);
  const [tick, setTick] = useStateH55(0);
  const [busy, setBusy] = useStateH55(false);
  const [shared, setShared] = useStateH55(false);
  const [say, setSay] = useStateH55("");
  const sent = useRefH55("");
  useEffectH55(() => {
    let live = true;
    hellooApi.puzzle(kind, hellooWordTz()).then((r) => {
      if (!live) return;
      const q = r.puzzle;
      setP(q); setTick(0);
      const saved = hellooPuzzleSaved(kind, q.day);
      if (kind === "dhaaga") setState(saved || [q.puzzle.numbers.find((x) => x[1] === 1)[0]]);
      else if (kind === "taara") setState(saved || Array(q.puzzle.size * q.puzzle.size).fill(0));
      else setState(saved || [...q.puzzle.givens].map(Number));
    }).catch((e) => { if (live) setErr((e && e.body && e.body.message) || `${info.name} is not loading right now.`); });
    return () => { live = false; };
  }, [kind]);
  useEffectH55(() => { if (!p || p.done) return undefined; const t = setInterval(() => setTick((x) => x + 1), 1000); return () => clearInterval(t); }, [p && p.done, p && p.day]);
  useEffectH55(() => { if (p && !p.done && state) hellooPuzzleSave(kind, p.day, state); }, [state]);

  const n = p ? p.puzzle.size : 6;
  const solvedGrid = p && p.done && p.solution;
  // What to send once the grid looks complete and breaks no rule.
  let answer = null, bad = new Set(), filled = 0;
  if (p && state) {
    if (kind === "taara") {
      const t = hellooTaaraBad(n, p.puzzle.regions, state); bad = t.bad; filled = t.stars.length;
      if (t.stars.length === n && !bad.size) answer = [...Array(n).keys()].map((r) => t.stars.find((i) => Math.floor(i / n) === r) % n).join("");
    } else if (kind === "dinraat") {
      bad = hellooDinRaatBad(n, state, p.puzzle.marks); filled = state.filter(Boolean).length;
      if (filled === n * n && !bad.size) answer = state.join("");
    } else if (kind === "sudoku6") {
      bad = hellooSudoku6Bad(state); filled = state.filter(Boolean).length;
      if (filled === 36 && !bad.size) answer = state.join("");
    } else if (kind === "dhaaga") {
      filled = state.length;
      if (state.length === n * n) answer = state;
    }
  }
  const key = answer ? String(answer) : "";
  useEffectH55(() => {
    if (!p || p.done || !key || sent.current === key || busy) return;
    sent.current = key;
    setBusy(true); setSay("");
    hellooApi.puzzleSolve(kind, { tz: hellooWordTz(), answer }).then((r) => { setP(r.puzzle); hellooPuzzleSave(kind, r.puzzle.day, null); })
      .catch((e) => setSay((e && e.body && e.body.message) || "That did not go through."))
      .then(() => setBusy(false));
  }, [key]);

  const { w, h } = hellooViewport();
  const boardPx = Math.floor(Math.max(240, Math.min(w - 32, h - 300, 420)));
  const cell = boardPx / n;
  const locked = !p || p.done;

  // ── Boards ──
  let board = null;
  if (p && state) {
    if (kind === "taara") {
      const reg = p.puzzle.regions;
      const sol = solvedGrid ? new Set([...p.solution].map((c, r) => r * n + Number(c))) : null;
      board = <div data-testid="puzzle-board" style={{ display: "grid", gridTemplateColumns: `repeat(${n}, ${cell}px)`, border: "2px solid #1F1535", borderRadius: 8, overflow: "hidden" }}>{Array.from({ length: n * n }, (_, i) => {
        const r = Math.floor(i / n), c = i % n;
        const m = sol ? (sol.has(i) ? 2 : 0) : state[i];
        const edge = (j) => (j < 0 || j >= n * n || reg[j] !== reg[i] ? "2px solid #1F1535" : "1px solid rgba(31,21,53,0.18)");
        return <button key={i} type="button" data-testid={`pz-${i}`} disabled={locked} onClick={() => setState((s) => { const x = s.slice(); x[i] = (x[i] + 1) % 3; return x; })} style={{ width: cell, height: cell, padding: 0, border: "none", borderRight: c === n - 1 ? "none" : edge(c === n - 1 ? -1 : i + 1), borderBottom: r === n - 1 ? "none" : edge(i + n), background: HELLOO_PUZZLE_COLORS[reg.charCodeAt(i) - 97], display: "flex", alignItems: "center", justifyContent: "center", cursor: locked ? "default" : "pointer", WebkitTapHighlightColor: "transparent" }}>{m === 2 ? <svg width={cell * 0.6} height={cell * 0.6} viewBox="0 0 24 24"><path d="M12 2l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 16.9 6.1 20l1.2-6.5L2.5 8.9 9.1 8z" fill={bad.has(i) ? "#DC2626" : "#B45309"} /></svg> : m === 1 ? <span style={{ fontSize: cell * 0.36, fontWeight: 700, color: "rgba(31,21,53,0.45)" }}>×</span> : null}</button>;
      })}</div>;
    } else if (kind === "dinraat") {
      const giv = p.puzzle.givens;
      const grid = solvedGrid ? [...p.solution].map(Number) : state;
      const sun = (sz) => <svg width={sz} height={sz} viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="#F59E0B" /></svg>;
      const moon = (sz) => <svg width={sz} height={sz} viewBox="0 0 24 24"><path d="M15 3a9 9 0 1 0 6 15.5A7.5 7.5 0 1 1 15 3z" fill="#4338CA" /></svg>;
      board = <div data-testid="puzzle-board" style={{ position: "relative", width: cell * n, height: cell * n }}><div style={{ display: "grid", gridTemplateColumns: `repeat(${n}, ${cell}px)`, border: "2px solid #1F1535", borderRadius: 8, overflow: "hidden" }}>{Array.from({ length: n * n }, (_, i) => {
        const r = Math.floor(i / n), c = i % n, given = giv[i] !== "0", v = grid[i];
        return <button key={i} type="button" data-testid={`pz-${i}`} disabled={locked || given} onClick={() => setState((s) => { const x = s.slice(); x[i] = (x[i] + 1) % 3; return x; })} style={{ width: cell, height: cell, padding: 0, border: "none", borderRight: c === n - 1 ? "none" : "1px solid #E5E7EB", borderBottom: r === n - 1 ? "none" : "1px solid #E5E7EB", background: bad.has(i) ? "#FEE2E2" : given ? "#F3F4F6" : "#fff", display: "flex", alignItems: "center", justifyContent: "center", cursor: locked || given ? "default" : "pointer", WebkitTapHighlightColor: "transparent" }}>{v === 1 ? sun(cell * 0.62) : v === 2 ? moon(cell * 0.62) : null}</button>;
      })}</div>{p.puzzle.marks.map((m, k) => {
        const ra = Math.floor(m.a / n), ca = m.a % n, side = m.b === m.a + 1;
        const x = side ? (ca + 1) * cell + 2 : ca * cell + cell / 2 + 2, y = side ? ra * cell + cell / 2 + 2 : (ra + 1) * cell + 2;
        return <span key={k} data-testid="dr-mark" style={{ position: "absolute", left: x - 9, top: y - 9, width: 18, height: 18, borderRadius: "50%", background: "#fff", border: "1px solid #CBD5E1", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, fontWeight: 900, color: "#475569", pointerEvents: "none" }}>{m.k === "=" ? "=" : "×"}</span>;
      })}</div>;
    } else if (kind === "sudoku6") {
      const giv = p.puzzle.givens;
      const grid = solvedGrid ? [...p.solution].map(Number) : state;
      board = <div data-testid="puzzle-board" style={{ display: "grid", gridTemplateColumns: `repeat(6, ${cell}px)`, border: "2px solid #1F1535", borderRadius: 8, overflow: "hidden" }}>{Array.from({ length: 36 }, (_, i) => {
        const r = Math.floor(i / 6), c = i % 6, given = giv[i] !== "0";
        const near = !locked && sel >= 0 && (Math.floor(sel / 6) === r || sel % 6 === c);
        return <button key={i} type="button" data-testid={`pz-${i}`} disabled={locked} onClick={() => setSel(i)} style={{ width: cell, height: cell, padding: 0, border: "none", borderRight: c === 5 ? "none" : `${c === 2 ? 2 : 1}px solid ${c === 2 ? "#1F1535" : "#D6D3E6"}`, borderBottom: r === 5 ? "none" : `${r % 2 === 1 ? 2 : 1}px solid ${r % 2 === 1 ? "#1F1535" : "#D6D3E6"}`, background: i === sel && !locked ? "#BBF7D0" : bad.has(i) ? "#FEE2E2" : near ? "#F0FDF4" : "#fff", fontSize: cell * 0.48, fontWeight: given ? 900 : 700, color: bad.has(i) ? "#DC2626" : given ? "#1F1535" : "#15803D", fontFamily: T.fontDisplay, cursor: locked ? "default" : "pointer", WebkitTapHighlightColor: "transparent" }}>{grid[i] || ""}</button>;
      })}</div>;
    } else if (kind === "dhaaga") {
      const path = solvedGrid ? p.solution.split(",").map(Number) : state;
      const num = new Map(p.puzzle.numbers.map(([c, k]) => [c, k]));
      const walls = new Set(p.puzzle.walls.map(([a, b]) => `${Math.min(a, b)}-${Math.max(a, b)}`));
      const wallBetween = (a, b) => walls.has(`${Math.min(a, b)}-${Math.max(a, b)}`);
      const last = p.puzzle.numbers.length;
      const step = (i) => {
        if (locked || i < 0) return;
        setState((s) => {
          const at = s.indexOf(i);
          if (at >= 0) return at === s.length - 1 ? s : s.slice(0, at + 1);
          const end = s[s.length - 1];
          const adjacent = (Math.abs(end - i) === n) || (Math.abs(end - i) === 1 && Math.floor(end / n) === Math.floor(i / n));
          if (!adjacent || wallBetween(end, i)) return s;
          let want = 1; for (const c of s) if (num.has(c)) want = num.get(c) + 1;
          if (num.has(i) && num.get(i) !== want) return s;
          if (num.get(i) === last && s.length + 1 !== n * n) return s;
          return s.concat([i]);
        });
      };
      const cellAt = (e) => { const box = e.currentTarget.getBoundingClientRect(); const c = Math.floor((e.clientX - box.left) / (box.width / n)), r = Math.floor((e.clientY - box.top) / (box.height / n)); return r < 0 || c < 0 || r >= n || c >= n ? -1 : r * n + c; };
      const centre = (i) => [(i % n) * cell + cell / 2, Math.floor(i / n) * cell + cell / 2];
      board = <div data-testid="puzzle-board" data-path={path.join(",")} onPointerDown={(e) => { if (locked) return; e.currentTarget.setPointerCapture && e.currentTarget.setPointerCapture(e.pointerId); step(cellAt(e)); }} onPointerMove={(e) => { if (locked || !(e.buttons & 1)) return; step(cellAt(e)); }} style={{ position: "relative", width: cell * n, height: cell * n, border: "2px solid #1F1535", borderRadius: 8, background: "#fff", touchAction: "none", userSelect: "none", cursor: locked ? "default" : "pointer", overflow: "hidden" }}>
        <svg width={cell * n} height={cell * n} style={{ position: "absolute", inset: 0 }}>
          {Array.from({ length: n - 1 }, (_, k) => <g key={k}><line x1={(k + 1) * cell} y1="0" x2={(k + 1) * cell} y2={cell * n} stroke="#E5E7EB" /><line x1="0" y1={(k + 1) * cell} x2={cell * n} y2={(k + 1) * cell} stroke="#E5E7EB" /></g>)}
          {path.length > 1 ? <polyline points={path.map((i) => centre(i).join(",")).join(" ")} fill="none" stroke={p.done ? "#16A34A" : "#E11D48"} strokeWidth={cell * 0.42} strokeLinecap="round" strokeLinejoin="round" opacity="0.85" /> : null}
          {p.puzzle.walls.map(([a, b], k) => { const ra = Math.floor(a / n), ca = a % n; const side = b === a + 1; return side ? <line key={k} x1={(ca + 1) * cell} y1={ra * cell} x2={(ca + 1) * cell} y2={(ra + 1) * cell} stroke="#1F1535" strokeWidth="5" strokeLinecap="round" /> : <line key={k} x1={ca * cell} y1={(ra + 1) * cell} x2={(ca + 1) * cell} y2={(ra + 1) * cell} stroke="#1F1535" strokeWidth="5" strokeLinecap="round" />; })}
          {p.puzzle.numbers.map(([c, k]) => { const [x, y] = centre(c); return <g key={c}><circle cx={x} cy={y} r={cell * 0.3} fill="#1F1535" /><text x={x} y={y + cell * 0.11} textAnchor="middle" fontSize={cell * 0.3} fontWeight="800" fill="#fff">{k}</text></g>; })}
        </svg>
        {Array.from({ length: n * n }, (_, i) => <span key={i} data-testid={`pz-${i}`} style={{ position: "absolute", left: (i % n) * cell, top: Math.floor(i / n) * cell, width: cell, height: cell }} />)}
      </div>;
      filled = path.length;
    }
  }
  const total = kind === "taara" ? n : n * n;
  const seconds = p ? p.seconds + (p.done ? 0 : tick) : 0;
  const clear = () => { if (!p || p.done) return; sent.current = ""; setSay(""); if (kind === "dhaaga") setState([p.puzzle.numbers.find((x) => x[1] === 1)[0]]); else if (kind === "taara") setState(Array(n * n).fill(0)); else setState([...p.puzzle.givens].map(Number)); };
  const undoThread = () => { if (kind === "dhaaga" && state && state.length > 1 && !locked) setState(state.slice(0, -1)); };
  const pad = kind === "sudoku6" && p && !p.done ? <div style={{ display: "flex", gap: 6, justifyContent: "center", marginTop: 12 }}>{[1, 2, 3, 4, 5, 6].map((d) => <button key={d} type="button" data-testid={`pz-num-${d}`} onClick={() => { if (sel < 0 || p.puzzle.givens[sel] !== "0") return; setState((s) => { const x = s.slice(); x[sel] = d; return x; }); }} className="v2-tap" style={{ width: 44, height: 50, borderRadius: 12, border: "none", background: T.surface, boxShadow: T.shadowCard, fontSize: 22, fontWeight: 800, color: T.ink, fontFamily: T.fontDisplay, cursor: "pointer" }}>{d}</button>)}<button type="button" data-testid="pz-erase" onClick={() => { if (sel < 0 || p.puzzle.givens[sel] !== "0") return; setState((s) => { const x = s.slice(); x[sel] = 0; return x; }); }} aria-label="Erase" className="v2-tap" style={{ width: 44, height: 50, borderRadius: 12, border: "none", background: T.surfaceAlt, fontSize: 18, color: T.inkSoft, cursor: "pointer" }}>⌫</button></div> : null;
  const small = (label, onClick, testid) => <button type="button" data-testid={testid} onClick={onClick} className="v2-tap" style={{ padding: "8px 16px", borderRadius: 999, border: "none", background: T.surfaceAlt, color: T.inkSoft, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{label}</button>;
  return <div role="dialog" aria-modal="true" aria-label={info.name} data-testid="puzzle-screen" data-kind={kind} data-state={!p ? "loading" : p.done ? "solved" : "playing"} style={{ position: "absolute", inset: 0, zIndex: 80, background: T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody, overflow: "hidden" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "calc(10px + env(safe-area-inset-top, 0px)) 12px 6px" }}>
      <button type="button" data-testid="puzzle-close" onClick={onClose} aria-label="Back" className="v2-tap" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: T.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlBack size={20} color={T.ink} /></button>
      {hellooPuzzleArt(kind, 36)}
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 17, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay }}>{info.name}</div><div style={{ fontSize: 11.5, fontWeight: 700, color: T.inkSoft, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p ? `${hellooWordDayText(p.day)} · ${info.line}` : info.line}</div></div>
      <span data-testid="puzzle-time" style={{ fontSize: 16, fontWeight: 900, color: p && p.done ? "#16A34A" : T.ink, fontVariantNumeric: "tabular-nums" }}>{hellooMmss(seconds)}</span>
    </div>
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", padding: "6px 16px 24px" }}>
      {err ? <div style={{ marginTop: 40, fontSize: 14, fontWeight: 700, color: T.negative }}>{err}</div> : !p || !state ? <div style={{ marginTop: 40, fontSize: 14, fontWeight: 700, color: T.inkSoft }}>Making today's puzzle…</div> : <>
        {p.done ? <div data-testid="puzzle-solved" style={{ width: "100%", maxWidth: boardPx, marginBottom: 12, padding: "12px 14px", borderRadius: 16, background: "linear-gradient(135deg,#DCFCE7,#E0F2FE)", display: "flex", alignItems: "center", gap: 10 }}><span style={{ fontSize: 26 }}>🎉</span><span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 15, fontWeight: 900, color: T.ink }}>Solved in {hellooMmss(p.seconds)}</span><span style={{ display: "block", fontSize: 12, fontWeight: 700, color: T.inkSoft }}>A new {info.name} tomorrow</span></span>{onShare ? <button type="button" data-testid="puzzle-share" disabled={shared} onClick={() => { setShared(true); onShare(p); }} className="v2-tap" style={{ padding: "8px 14px", borderRadius: 999, border: "none", background: shared ? T.surfaceAlt : T.gradButton, color: shared ? T.inkSoft : "#fff", fontSize: 12.5, fontWeight: 800, cursor: shared ? "default" : "pointer" }}>{shared ? "Sent" : "Send to chat"}</button> : null}</div> : <div style={{ width: "100%", maxWidth: boardPx, marginBottom: 10, fontSize: 12.5, fontWeight: 600, color: T.inkSoft, lineHeight: 1.45 }}>{info.how}</div>}
        {board}
        {pad}
        {!p.done ? <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 14 }}><span data-testid="puzzle-progress" style={{ fontSize: 12.5, fontWeight: 800, color: T.inkSoft }}>{busy ? "Checking…" : `${Math.min(filled, total)} / ${total}`}</span>{kind === "dhaaga" ? small("Undo", undoThread, "puzzle-undo") : null}{small("Clear", clear, "puzzle-clear")}</div> : null}
        {say ? <div data-testid="puzzle-say" style={{ marginTop: 10, fontSize: 13, fontWeight: 800, color: T.negative }}>{say}</div> : null}
      </>}
    </div>
  </div>;
}

// A solved puzzle in a chat.
function HellooPuzzleCard({ m }) {
  const g = m.game || {};
  const info = HELLOO_PUZZLES.find((x) => x.kind === g.level) || { name: "Puzzle", kind: "" };
  const mineCard = m.from === "me";
  const top = <div style={{ display: "flex", alignItems: "center", gap: 12, padding: 12, background: "linear-gradient(135deg,#FEF3C7,#FFE4E6)" }}>{hellooPuzzleArt(info.kind, 46)}<div><div style={{ fontSize: 11.5, fontWeight: 800, color: "#9F1239" }}>{info.name} · {hellooWordDayText(g.day)}</div><div style={{ fontSize: 22, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay, lineHeight: 1.1 }}>{hellooMmss(g.seconds)}</div></div></div>;
  return hellooCardShell("game-card-puzzle", "won", top, mineCard ? "You solved it" : "Solved it", mineCard ? "Your time" : `Can you beat ${hellooMmss(g.seconds)}?`, T.inkSoft, hellooCardButton(mineCard ? "Open" : "Play", !mineCard, m.onPlay, "game-card-puzzle-play"));
}
