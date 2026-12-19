// src/screens/School.jsx
//
// GLOOBAL School, part 1: the Question Centre (GLOOBAL's
// server/lib/questionCentre.js). A parent adds their children — first name,
// class, school and city, with the parent's consent — and each child plays:
//   - Today's set: the same 10 questions for every child in their class band
//   - Practice: 10 questions of one subject, any time
//   - Challenge a friend: share a code; the friend's child plays the same 10
//   - The weekly contest: 15 questions in 10 minutes, Sundays 9 am–9 pm
//   - Leaderboards (India, state, city, school) and badges
// A child has no account, chats, ads or payments here: only questions.
// The right answers stay on the server until the child answers.
import { useState as useStateH57, useEffect as useEffectH57, useRef as useRefH57 } from "react";
import { GraduationCap as HlSchoolCap, Flame as HlSchoolFlame, Trophy as HlSchoolTrophy, Swords as HlSchoolSwords, BookOpen as HlSchoolBook, CalendarDays as HlSchoolDay, Medal as HlSchoolMedal, Plus as HlSchoolPlus, Check as HlSchoolCheck, X as HlSchoolX, Share2 as HlSchoolShare, Timer as HlSchoolTimer, Settings as HlSchoolCog } from "lucide-react";

var hellooSchoolApi = {
  about: () => gloobalApiClient.get("/api/school"),
  addKid: (body) => gloobalApiClient.post("/api/school/kids", body),
  editKid: (id, body) => gloobalApiClient.patch(`/api/school/kids/${id}`, body),
  removeKid: (id) => gloobalApiClient.delete(`/api/school/kids/${id}`),
  home: (id) => gloobalApiClient.get(`/api/school/kids/${id}/home`),
  daily: (id) => gloobalApiClient.post(`/api/school/kids/${id}/daily`, {}),
  practice: (id, subject) => gloobalApiClient.post(`/api/school/kids/${id}/practice`, { subject }),
  challenge: (id, subject) => gloobalApiClient.post(`/api/school/kids/${id}/challenge`, { subject }),
  join: (id, code) => gloobalApiClient.post(`/api/school/kids/${id}/challenge/${encodeURIComponent(code)}`, {}),
  challengeResult: (id, code) => gloobalApiClient.get(`/api/school/kids/${id}/challenge/${encodeURIComponent(code)}`),
  weekly: (id) => gloobalApiClient.post(`/api/school/kids/${id}/weekly`, {}),
  answer: (roundId, kidId, answers) => gloobalApiClient.post(`/api/school/rounds/${roundId}/answer`, { kidId, answers }),
  leaders: (id, scope, board) => gloobalApiClient.get(`/api/school/kids/${id}/leaders?scope=${scope}&board=${board}`),
};
var hellooSchoolErr = (e, fallback) => (e && e.body && e.body.message) || (e && e.message) || fallback;
var HELLOO_SCHOOL_SUBJECTS = [["maths", "Maths"], ["science", "Science"], ["english", "English"], ["gk", "GK"]];
var hellooSchoolTime = (ms) => { const s = Math.max(0, Math.round((ms || 0) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
var hellooSchoolWhen = (iso) => { try { return new Date(iso).toLocaleString("en-IN", { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }); } catch (e) { return ""; } };

function HellooSchoolButton({ children, onClick, testid, ghost = false, disabled = false, style }) {
  return <button type="button" data-testid={testid} disabled={disabled} onClick={onClick} className="v2-tap" style={{ width: "100%", padding: "13px 16px", borderRadius: 14, border: ghost ? `1.5px solid ${T.line}` : "none", background: ghost ? "transparent" : T.accent, color: ghost ? T.ink : "#fff", fontSize: 15, fontWeight: 800, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.55 : 1, fontFamily: T.fontBody, ...style }}>{children}</button>;
}
function HellooSchoolChip({ label, onClick, testid, active = false }) {
  return <button type="button" data-testid={testid} onClick={onClick} className="v2-tap" style={{ padding: "9px 14px", borderRadius: 999, border: `1.5px solid ${active ? T.accent : T.line}`, background: active ? T.accentSoft : "transparent", color: active ? T.accent : T.ink, fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{label}</button>;
}
function HellooSchoolTile({ Icon, title, note, children, testid, tint }) {
  return <HellooCard style={{ padding: "14px 15px", marginBottom: 10 }}><div data-testid={testid}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: children ? 11 : 0 }}>
      <span style={{ width: 38, height: 38, borderRadius: 12, background: tint || T.accentSoft, color: T.accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={19} /></span>
      <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 15.5, fontWeight: 800, color: T.ink }}>{title}</span>{note ? <span style={{ display: "block", fontSize: 12.5, color: T.inkSoft, marginTop: 1 }}>{note}</span> : null}</span>
    </div>
    {children}
  </div></HellooCard>;
}
function HellooSchoolField({ label, value, onChange, testid, placeholder, maxLength }) {
  return <label style={{ display: "block", marginBottom: 12 }}><span style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: T.inkSoft, marginBottom: 5 }}>{label}</span><input data-testid={testid} value={value} maxLength={maxLength} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} style={{ width: "100%", boxSizing: "border-box", padding: "12px 13px", borderRadius: 12, border: `1.5px solid ${T.line}`, background: T.surface, color: T.ink, fontSize: 15, fontFamily: T.fontBody, outline: "none" }} /></label>;
}

// Adding or editing a child, with the parent's consent.
function HellooSchoolKidForm({ kid, onSaved, onCancel, onRemoved }) {
  const [f, setF] = useStateH57(() => ({ name: kid ? kid.name : "", classLevel: kid ? kid.classLevel : null, school: kid ? kid.school : "", city: kid ? kid.city : "", state: kid ? kid.state : "", leaderboard: kid ? kid.leaderboard : false, consent: Boolean(kid) }));
  const [busy, setBusy] = useStateH57(false);
  const [err, setErr] = useStateH57("");
  const set = (k) => (v) => setF((x) => ({ ...x, [k]: v }));
  const save = async () => {
    setBusy(true); setErr("");
    try {
      const r = kid ? await hellooSchoolApi.editKid(kid.id, { name: f.name, classLevel: f.classLevel, school: f.school, city: f.city, state: f.state, leaderboard: f.leaderboard }) : await hellooSchoolApi.addKid(f);
      onSaved(r.kid);
    } catch (e) { setErr(hellooSchoolErr(e, "Could not save just now.")); setBusy(false); }
  };
  const remove = async () => {
    if (!kid || !window.confirm(`Remove ${kid.name} and everything kept about them?`)) return;
    setBusy(true);
    try { await hellooSchoolApi.removeKid(kid.id); onRemoved(); } catch (e) { setErr(hellooSchoolErr(e, "Could not remove just now.")); setBusy(false); }
  };
  return <div data-testid="school-kid-form" style={{ padding: "4px 16px 30px" }}>
    <HellooSchoolField label="First name" value={f.name} onChange={set("name")} testid="school-kid-name" placeholder="e.g. Aarav" maxLength={20} />
    <span style={{ display: "block", fontSize: 12.5, fontWeight: 800, color: T.inkSoft, marginBottom: 6 }}>Class</span>
    <div data-testid="school-kid-class" style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 7, marginBottom: 14 }}>{Array.from({ length: 12 }, (_, i) => i + 1).map((c) => <button key={c} type="button" data-testid={`school-class-${c}`} onClick={() => set("classLevel")(c)} className="v2-tap" style={{ padding: "10px 0", borderRadius: 11, border: `1.5px solid ${f.classLevel === c ? T.accent : T.line}`, background: f.classLevel === c ? T.accent : "transparent", color: f.classLevel === c ? "#fff" : T.ink, fontWeight: 800, fontSize: 14, cursor: "pointer", fontFamily: T.fontBody }}>{c}</button>)}</div>
    <HellooSchoolField label="School (optional)" value={f.school} onChange={set("school")} testid="school-kid-school" maxLength={60} />
    <div style={{ display: "flex", gap: 10 }}><div style={{ flex: 1 }}><HellooSchoolField label="City" value={f.city} onChange={set("city")} testid="school-kid-city" maxLength={40} /></div><div style={{ flex: 1 }}><HellooSchoolField label="State" value={f.state} onChange={set("state")} testid="school-kid-state" maxLength={40} /></div></div>
    <HellooCard style={{ padding: "12px 14px", marginBottom: 10 }}><div style={{ display: "flex", alignItems: "center", gap: 12 }}><span style={{ flex: 1, fontSize: 13.5, color: T.ink, lineHeight: 1.45 }}><b>Show on leaderboards</b><br /><span style={{ color: T.inkSoft, fontSize: 12.5 }}>By first name, class and city only. Off unless you turn it on.</span></span><HellooAppSwitch on={f.leaderboard} onFlip={() => set("leaderboard")(!f.leaderboard)} label="Show on leaderboards" testid="school-kid-boards" /></div></HellooCard>
    {!kid ? <HellooCard style={{ padding: "12px 14px", marginBottom: 14 }}><div style={{ display: "flex", alignItems: "center", gap: 12 }}><span style={{ flex: 1, fontSize: 13.5, color: T.ink, lineHeight: 1.45 }}><b>I am this child's parent or guardian</b><br /><span style={{ color: T.inkSoft, fontSize: 12.5 }}>and I agree to GLOOBAL keeping their first name, class and place for the Question Centre. They get no chats, ads or payments.</span></span><HellooAppSwitch on={f.consent} onFlip={() => set("consent")(!f.consent)} label="I agree as parent or guardian" testid="school-kid-consent" /></div></HellooCard> : null}
    {err ? <div data-testid="school-error" style={{ color: T.negative || "#c62828", fontSize: 13, fontWeight: 700, margin: "0 2px 10px" }}>{err}</div> : null}
    <HellooSchoolButton testid="school-kid-save" disabled={busy || !f.name.trim() || !f.classLevel || !f.consent} onClick={save}>{kid ? "Save" : "Add child"}</HellooSchoolButton>
    <HellooSchoolButton ghost style={{ marginTop: 9 }} onClick={onCancel}>Cancel</HellooSchoolButton>
    {kid ? <button type="button" data-testid="school-kid-remove" onClick={remove} style={{ display: "block", margin: "16px auto 0", background: "none", border: "none", color: T.negative || "#c62828", fontWeight: 800, fontSize: 13.5, cursor: "pointer" }}>Remove {kid.name}</button> : null}
  </div>;
}

// One question at a time; the weekly contest shows its clock.
function HellooSchoolPlay({ round, onDone, onQuit }) {
  const [n, setN] = useStateH57(0);
  const [answers, setAnswers] = useStateH57([]);
  const [busy, setBusy] = useStateH57(false);
  const [left, setLeft] = useStateH57(round.limitMs ? round.limitMs - (Date.now() - new Date(round.startedAt).getTime()) : 0);
  const sent = useRefH57(false);
  const submit = async (list) => {
    if (sent.current) return;
    sent.current = true; setBusy(true);
    try { onDone(await hellooSchoolApi.answer(round.id, round.kidId, list)); } catch (e) { sent.current = false; setBusy(false); window.alert(hellooSchoolErr(e, "Could not send the answers. Try again.")); }
  };
  useEffectH57(() => {
    if (!round.limitMs) return undefined;
    const t = setInterval(() => {
      const l = round.limitMs - (Date.now() - new Date(round.startedAt).getTime());
      setLeft(l);
      if (l <= 0) { clearInterval(t); submit(answersRef.current); }
    }, 500);
    return () => clearInterval(t);
  }, []);
  const answersRef = useRefH57(answers);
  answersRef.current = answers;
  const q = round.questions[n];
  const choose = (i) => {
    if (busy) return;
    const next = answers.slice(); next[n] = i; setAnswers(next);
    if (n + 1 < round.questions.length) setTimeout(() => setN(n + 1), 180);
    else submit(next);
  };
  const title = round.kind === "daily" ? "Today's set" : round.kind === "weekly" ? "Weekly contest" : round.kind === "challenge" ? "Challenge" : `${round.subjectName} practice`;
  return <div data-testid="school-play" style={{ padding: "4px 16px 30px" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
      <span style={{ flex: 1, fontSize: 13, fontWeight: 800, color: T.inkSoft }}>{title} · <span data-testid="school-progress">{n + 1} of {round.questions.length}</span></span>
      {round.limitMs ? <span data-testid="school-clock" style={{ display: "inline-flex", alignItems: "center", gap: 5, padding: "4px 10px", borderRadius: 999, background: left < 60000 ? "rgba(198,40,40,0.12)" : T.accentSoft, color: left < 60000 ? (T.negative || "#c62828") : T.accent, fontWeight: 800, fontSize: 13 }}><HlSchoolTimer size={14} />{hellooSchoolTime(left)}</span> : null}
      <button type="button" aria-label="Stop" onClick={onQuit} style={{ background: "none", border: "none", color: T.inkSoft, cursor: "pointer", padding: 4 }}><HlSchoolX size={20} /></button>
    </div>
    <div style={{ height: 6, borderRadius: 3, background: T.line, marginBottom: 18, overflow: "hidden" }}><div style={{ width: `${(n / round.questions.length) * 100}%`, height: "100%", background: T.accent, transition: "width 0.2s" }} /></div>
    <div style={{ fontSize: 12, fontWeight: 800, color: T.accent, textTransform: "uppercase", letterSpacing: 0.6, marginBottom: 6 }}>{q.subjectName}</div>
    <div data-testid="school-question" style={{ fontSize: 20, fontWeight: 800, color: T.ink, lineHeight: 1.35, marginBottom: 18 }}>{q.q}</div>
    <div style={{ display: "grid", gap: 9 }}>{q.options.map((o, i) => <button key={`${n}-${i}`} type="button" data-testid="school-option" onClick={() => choose(i)} disabled={busy} className="v2-tap" style={{ textAlign: "left", padding: "14px 15px", borderRadius: 14, border: `1.5px solid ${answers[n] === i ? T.accent : T.line}`, background: answers[n] === i ? T.accentSoft : (HT.cardBg || T.surface), color: T.ink, fontSize: 15.5, fontWeight: 700, cursor: "pointer", fontFamily: T.fontBody, display: "flex", alignItems: "center", gap: 11 }}><span style={{ width: 26, height: 26, borderRadius: 8, background: T.surfaceSunk || T.accentSoft, color: T.inkSoft, fontSize: 13, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{"ABCD"[i]}</span>{o}</button>)}</div>
    {n > 0 && !busy ? <button type="button" onClick={() => setN(n - 1)} style={{ marginTop: 14, background: "none", border: "none", color: T.inkSoft, fontWeight: 700, fontSize: 13, cursor: "pointer" }}>← Back to question {n}</button> : null}
    {busy ? <div style={{ marginTop: 16, textAlign: "center", color: T.inkSoft, fontSize: 13 }}>Checking your answers…</div> : null}
  </div>;
}

// The score, every question with the right answer and why, and new badges.
function HellooSchoolResult({ round, badges, kid, onHome, onShare }) {
  const r = round.result;
  const great = r.correct / r.total >= 0.8;
  return <div data-testid="school-result" style={{ padding: "4px 16px 30px" }}>
    <HellooCard style={{ padding: "20px 16px", marginBottom: 12, textAlign: "center" }}>
      <div style={{ fontSize: 13, fontWeight: 800, color: T.inkSoft }}>{kid.name}'s score</div>
      <div data-testid="school-score" style={{ fontSize: 44, fontWeight: 900, color: great ? T.accent : T.ink, lineHeight: 1.1, margin: "4px 0" }}>{r.correct}/{r.total}</div>
      <div style={{ fontSize: 13, color: T.inkSoft }}>{r.late ? "The time was up before the answers arrived." : `in ${hellooSchoolTime(r.ms)}`}{great && !r.late ? " · well done!" : ""}</div>
    </HellooCard>
    {badges && badges.length ? <HellooCard style={{ padding: "12px 14px", marginBottom: 12, background: "rgba(255,193,7,0.12)" }}><div data-testid="school-new-badges">{badges.map((b) => <div key={b.key} style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 0" }}><HlSchoolMedal size={20} color="#b7791f" /><span style={{ fontSize: 14, color: T.ink }}><b>New badge: {b.name}</b> · {b.words}</span></div>)}</div></HellooCard> : null}
    {round.kind === "challenge" && round.code ? <HellooCard style={{ padding: "14px", marginBottom: 12 }}><div data-testid="school-challenge-code" style={{ textAlign: "center" }}>
      <div style={{ fontSize: 13, color: T.inkSoft, fontWeight: 700 }}>Challenge a friend with this code</div>
      <div style={{ fontSize: 30, fontWeight: 900, letterSpacing: 5, color: T.ink, margin: "6px 0 10px", fontFamily: "monospace" }}>{round.code}</div>
      <HellooSchoolButton testid="school-share-code" onClick={() => onShare(round.code)}><span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}><HlSchoolShare size={17} />Share the challenge</span></HellooSchoolButton>
    </div></HellooCard> : null}
    <div style={{ fontSize: 13, fontWeight: 800, color: T.inkSoft, margin: "4px 4px 8px" }}>The answers</div>
    {round.questions.map((q, i) => { const a = r.answers[i]; return <HellooCard key={i} style={{ padding: "12px 14px", marginBottom: 8 }}><div data-testid="school-answer">
      <div style={{ display: "flex", gap: 9 }}><span style={{ width: 22, height: 22, borderRadius: 11, flexShrink: 0, background: a.correct ? "rgba(46,125,50,0.15)" : "rgba(198,40,40,0.12)", color: a.correct ? "#2e7d32" : (T.negative || "#c62828"), display: "inline-flex", alignItems: "center", justifyContent: "center" }}>{a.correct ? <HlSchoolCheck size={14} /> : <HlSchoolX size={14} />}</span><span style={{ fontSize: 14, fontWeight: 700, color: T.ink, lineHeight: 1.4 }}>{q.q}</span></div>
      <div style={{ fontSize: 13, color: T.ink, margin: "6px 0 0 31px" }}>Right answer: <b>{q.options[a.right]}</b>{!a.correct && a.chose != null ? <span style={{ color: T.inkSoft }}> · you chose {q.options[a.chose]}</span> : null}{a.chose == null ? <span style={{ color: T.inkSoft }}> · not answered</span> : null}</div>
      <div style={{ fontSize: 12.5, color: T.inkSoft, margin: "3px 0 0 31px", lineHeight: 1.45 }}>{a.why}</div>
    </div></HellooCard>; })}
    <HellooSchoolButton testid="school-back-home" style={{ marginTop: 6 }} onClick={onHome}>Back to {kid.name}'s page</HellooSchoolButton>
  </div>;
}

function HellooSchoolLeaders({ kid }) {
  const [scope, setScope] = useStateH57("india");
  const [board, setBoard] = useStateH57("weekly");
  const [data, setData] = useStateH57(null);
  const [err, setErr] = useStateH57("");
  useEffectH57(() => { let live = true; setData(null); setErr(""); hellooSchoolApi.leaders(kid.id, scope, board).then((r) => { if (live) setData(r); }).catch((e) => { if (live) setErr(hellooSchoolErr(e, "Could not load the leaderboard.")); }); return () => { live = false; }; }, [kid.id, scope, board]);
  return <div data-testid="school-leaders" style={{ padding: "4px 16px 30px" }}>
    <div style={{ display: "flex", gap: 7, marginBottom: 9 }}>{[["weekly", "Weekly contest"], ["daily", "Today's sets, 7 days"]].map(([k, l]) => <HellooSchoolChip key={k} label={l} active={board === k} testid={`school-board-${k}`} onClick={() => setBoard(k)} />)}</div>
    <div style={{ display: "flex", gap: 7, marginBottom: 12, flexWrap: "wrap" }}>{[["india", "India"], ["state", "State"], ["city", "City"], ["school", "School"]].map(([k, l]) => <HellooSchoolChip key={k} label={l} active={scope === k} testid={`school-scope-${k}`} onClick={() => setScope(k)} />)}</div>
    {err ? <HellooCard style={{ padding: 14, fontSize: 13.5, color: T.inkSoft }}>{err}</HellooCard> : !data ? <div style={{ color: T.inkSoft, fontSize: 13, padding: 10 }}>Loading…</div> : <>
      <div style={{ fontSize: 12.5, color: T.inkSoft, margin: "0 4px 8px" }}>{data.bandName} · {data.place} · {data.label}</div>
      {!data.onBoards ? <HellooCard style={{ padding: "11px 14px", marginBottom: 10, fontSize: 13, color: T.inkSoft }}>{kid.name} is not shown on leaderboards. You can turn it on in {kid.name}'s settings.</HellooCard> : null}
      {data.top.length ? <HellooCard>{data.top.map((r, i) => <div key={i} data-testid="school-leader" style={{ display: "flex", alignItems: "center", gap: 11, padding: "10px 14px", borderTop: i ? `1px solid ${T.line}` : "none", background: r.mine ? T.accentSoft : "transparent" }}>
        <span style={{ width: 26, fontSize: 15, fontWeight: 900, color: r.rank <= 3 ? "#b7791f" : T.inkSoft, textAlign: "center" }}>{r.rank}</span>
        <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14.5, fontWeight: 800, color: T.ink }}>{r.name}{r.mine ? " (you)" : ""}</span><span style={{ display: "block", fontSize: 12, color: T.inkSoft }}>Class {r.classLevel}{r.city ? ` · ${r.city}` : ""}</span></span>
        <span style={{ textAlign: "right" }}><span style={{ display: "block", fontSize: 15, fontWeight: 900, color: T.ink }}>{r.correct}</span><span style={{ display: "block", fontSize: 11, color: T.inkFaint }}>{hellooSchoolTime(r.ms)}</span></span>
      </div>)}</HellooCard> : <HellooCard style={{ padding: 16, fontSize: 13.5, color: T.inkSoft, textAlign: "center" }}>No one on this leaderboard yet.</HellooCard>}
      {data.me && data.me.rank > data.top.length ? <div style={{ fontSize: 13, color: T.ink, margin: "10px 4px" }}>{kid.name} is number <b>{data.me.rank}</b> of {data.count}.</div> : null}
    </>}
  </div>;
}

function HellooSchoolScreen({ onBack, startCode = "", onToast }) {
  const [about, setAbout] = useStateH57(null);
  const [kids, setKids] = useStateH57(null);
  const [kidId, setKidId] = useStateH57("");
  const [view, setView] = useStateH57("kids");
  const [home, setHome] = useStateH57(null);
  const [round, setRound] = useStateH57(null);
  const [done, setDone] = useStateH57(null);
  const [code, setCode] = useStateH57(startCode);
  const [vs, setVs] = useStateH57(null);
  const [busy, setBusy] = useStateH57("");
  const [err, setErr] = useStateH57("");
  const kid = (kids || []).find((k) => k.id === kidId) || null;
  const toast = (m) => (onToast ? onToast(m) : null);

  const loadKids = () => hellooSchoolApi.about().then((r) => { setAbout(r); setKids(r.kids || []); return r.kids || []; }).catch((e) => { setErr(hellooSchoolErr(e, "Could not open the Question Centre.")); setKids([]); return []; });
  useEffectH57(() => { loadKids().then((list) => { if (!list.length) setView("add"); }); }, []);
  const loadHome = (id) => hellooSchoolApi.home(id).then((r) => { setHome(r); setKids((ks) => (ks || []).map((k) => (k.id === id ? r.kid : k))); }).catch(() => {});
  const openKid = (id) => { setKidId(id); setHome(null); setView(code ? "join" : "home"); loadHome(id); };

  const play = async (what, fn) => {
    setBusy(what); setErr("");
    try { const r = await fn(); const rd = { ...r.round, kidId }; setRound(rd); if (rd.done) { setDone({ round: rd, badges: [] }); setView("result"); } else setView("play"); } catch (e) { setErr(hellooSchoolErr(e, "Could not start just now.")); }
    setBusy("");
  };
  const share = async (c) => {
    const link = `${window.location.origin}/?school=${c}`;
    const text = `${kid ? kid.name : "I"} challenged you on GLOOBAL School's Question Centre! Code ${c} · ${link}`;
    try { if (navigator.share) { await navigator.share({ title: "GLOOBAL School challenge", text, url: link }); return; } } catch (e) { /* cancelled */ }
    try { await navigator.clipboard.writeText(text); toast("Challenge copied. Paste it in a chat."); } catch (e) { toast(`Code: ${c}`); }
  };
  const openVs = async (c) => { setErr(""); try { setVs(await hellooSchoolApi.challengeResult(kidId, c)); setView("vs"); } catch (e) { setErr(hellooSchoolErr(e, "Could not load the challenge.")); } };

  const back = () => {
    if (view === "play") { if (window.confirm("Stop this round? Answers so far will not be sent.")) { setView("home"); loadHome(kidId); } return; }
    if (["result", "leaders", "badges", "edit", "vs", "join"].includes(view)) { setView("home"); loadHome(kidId); return; }
    if (view === "home" || (view === "add" && kids && kids.length)) { setView("kids"); return; }
    onBack();
  };
  const titles = { kids: "Question Centre", add: "Add a child", edit: kid ? `${kid.name}'s settings` : "", home: kid ? kid.name : "", play: kid ? kid.name : "", result: "Result", leaders: "Leaderboards", badges: "Badges", vs: "Challenge", join: "A challenge for you" };

  let body = null;
  if (kids === null) body = <div style={{ padding: 20, color: T.inkSoft }}>Opening…</div>;
  else if (view === "add") body = <><div style={{ padding: "0 20px 10px", fontSize: 13, color: T.inkSoft, lineHeight: 1.5 }}>Add your child to play GLOOBAL School's questions on your Helloo. Children get only questions here: no chats, ads or payments.</div><HellooSchoolKidForm onSaved={(k) => { setKids((ks) => [...(ks || []), k]); openKid(k.id); }} onCancel={() => (kids.length ? setView("kids") : onBack())} /></>;
  else if (view === "edit" && kid) body = <HellooSchoolKidForm kid={kid} onSaved={(k) => { setKids((ks) => ks.map((x) => (x.id === k.id ? k : x))); setView("home"); loadHome(k.id); }} onCancel={() => setView("home")} onRemoved={() => { setKids((ks) => ks.filter((x) => x.id !== kidId)); setKidId(""); setView("kids"); }} />;
  else if (view === "kids") body = <div style={{ padding: "0 16px 30px" }}>
    <HellooCard style={{ padding: "16px", marginBottom: 12, background: T.accentSoft }}><div style={{ display: "flex", gap: 12, alignItems: "center" }}><HlSchoolCap size={30} color={T.accent} /><div style={{ fontSize: 13.5, color: T.ink, lineHeight: 1.45 }}><b>GLOOBAL School</b><br />Questions for Class 1 to 12: a new set every day, practice, challenges and a contest every Sunday.</div></div></HellooCard>
    {code ? <HellooCard style={{ padding: "12px 14px", marginBottom: 12 }}><div data-testid="school-pending-code" style={{ fontSize: 13.5, color: T.ink }}>Challenge <b>{code}</b> is waiting. Choose who will play it.</div></HellooCard> : null}
    {kids.length ? <HellooCard>{kids.map((k, i) => <button key={k.id} type="button" data-testid="school-kid" onClick={() => openKid(k.id)} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", border: "none", borderTop: i ? `1px solid ${T.line}` : "none", background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}>
      <HellooAppFace name={k.name} />
      <span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 15.5, fontWeight: 800, color: T.ink }}>{k.name}</span><span style={{ display: "block", fontSize: 12.5, color: T.inkSoft }}>Class {k.classLevel}{k.city ? ` · ${k.city}` : ""}{k.streak ? ` · ${k.streak}-day streak` : ""}</span></span>
      {k.streak ? <HlSchoolFlame size={18} color="#e65100" /> : null}
    </button>)}</HellooCard> : null}
    {kids.length < ((about && about.kidsMax) || 5) ? <HellooSchoolButton ghost testid="school-add-kid" style={{ marginTop: 12 }} onClick={() => setView("add")}><span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><HlSchoolPlus size={17} />Add a child</span></HellooSchoolButton> : null}
    {err ? <div style={{ color: T.negative || "#c62828", fontSize: 13, marginTop: 10 }}>{err}</div> : null}
  </div>;
  else if (view === "join" && kid) body = <div style={{ padding: "4px 16px 30px" }}><HellooSchoolTile Icon={HlSchoolSwords} title={`Challenge ${code}`} note={`${kid.name} plays the same 10 questions as the friend who sent it.`} testid="school-join">
    <HellooSchoolButton testid="school-join-play" disabled={busy === "join"} onClick={() => play("join", () => hellooSchoolApi.join(kidId, code))}>Play the challenge</HellooSchoolButton>
  </HellooSchoolTile>{err ? <div data-testid="school-error" style={{ color: T.negative || "#c62828", fontSize: 13 }}>{err}</div> : null}</div>;
  else if (view === "home" && kid) {
    const h = home;
    body = <div data-testid="school-home" style={{ padding: "0 16px 30px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 4px 12px" }}>
        <span style={{ flex: 1, fontSize: 13, color: T.inkSoft }}>Class {kid.classLevel} · {kid.bandName} questions{kid.school ? ` · ${kid.school}` : ""}</span>
        {kid.streak ? <span data-testid="school-streak" style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 10px", borderRadius: 999, background: "rgba(230,81,0,0.12)", color: "#e65100", fontSize: 12.5, fontWeight: 800 }}><HlSchoolFlame size={14} />{kid.streak} days</span> : null}
        <button type="button" aria-label={`${kid.name}'s settings`} data-testid="school-kid-settings" onClick={() => setView("edit")} style={{ background: "none", border: "none", color: T.inkSoft, cursor: "pointer", padding: 4 }}><HlSchoolCog size={19} /></button>
      </div>
      <HellooSchoolTile Icon={HlSchoolDay} title="Today's set" note={h && h.today.done ? `Done: ${h.today.correct} of ${h.today.total} right. A new set tomorrow.` : "10 questions, the same for everyone in your class band."} testid="school-today">
        <HellooSchoolButton testid="school-today-play" disabled={busy === "daily"} ghost={Boolean(h && h.today.done)} onClick={() => play("daily", () => hellooSchoolApi.daily(kidId))}>{h && h.today.done ? "See today's answers" : "Play today's set"}</HellooSchoolButton>
      </HellooSchoolTile>
      <HellooSchoolTile Icon={HlSchoolTrophy} tint="rgba(255,193,7,0.18)" title="Weekly contest" note={!h ? "" : h.weekly.done ? `Done: ${h.weekly.correct} of ${h.weekly.total}. See where you stand on the leaderboard.` : h.weekly.open ? `Open now until ${hellooSchoolWhen(h.weekly.closesAt)}. 15 questions in ${h.weekly.minutes} minutes, once.` : `Every Sunday, 9 am to 9 pm. Next: ${hellooSchoolWhen(h.weekly.opensAt)}.`} testid="school-weekly">
        {h && h.weekly.open && !h.weekly.done ? <HellooSchoolButton testid="school-weekly-play" disabled={busy === "weekly"} onClick={() => { if (!h.weekly.started && !window.confirm("The clock starts now: 15 questions in 10 minutes, one try. Ready?")) return; play("weekly", () => hellooSchoolApi.weekly(kidId)); }}>{h.weekly.started ? "Carry on" : "Start the contest"}</HellooSchoolButton> : null}
      </HellooSchoolTile>
      <HellooSchoolTile Icon={HlSchoolBook} title="Practice" note="10 questions of one subject, as often as you like." testid="school-practice">
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap" }}>{HELLOO_SCHOOL_SUBJECTS.map(([k, l]) => <HellooSchoolChip key={k} label={l} testid={`school-practice-${k}`} onClick={() => play("practice", () => hellooSchoolApi.practice(kidId, k))} />)}</div>
      </HellooSchoolTile>
      <HellooSchoolTile Icon={HlSchoolSwords} title="Challenge a friend" note="Play 10 questions, then send the code to a friend." testid="school-challenge">
        <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginBottom: 10 }}>{HELLOO_SCHOOL_SUBJECTS.map(([k, l]) => <HellooSchoolChip key={k} label={l} testid={`school-challenge-${k}`} onClick={() => play("challenge", () => hellooSchoolApi.challenge(kidId, k))} />)}</div>
        <div style={{ display: "flex", gap: 8 }}><input data-testid="school-code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))} placeholder="Have a code?" style={{ flex: 1, minWidth: 0, padding: "10px 12px", borderRadius: 11, border: `1.5px solid ${T.line}`, background: T.surface, color: T.ink, fontSize: 15, fontWeight: 800, letterSpacing: 2, fontFamily: "monospace", outline: "none" }} /><button type="button" data-testid="school-code-go" disabled={code.length !== 6} onClick={() => setView("join")} style={{ padding: "0 14px", borderRadius: 11, border: "none", background: code.length === 6 ? T.accent : T.line, color: "#fff", fontWeight: 800, cursor: "pointer" }}>Play</button><button type="button" data-testid="school-code-result" disabled={code.length !== 6} onClick={() => openVs(code)} style={{ padding: "0 12px", borderRadius: 11, border: `1.5px solid ${T.line}`, background: "transparent", color: T.ink, fontWeight: 800, cursor: "pointer" }}>Result</button></div>
      </HellooSchoolTile>
      <div style={{ display: "flex", gap: 10 }}>
        <HellooSchoolButton ghost testid="school-open-leaders" onClick={() => setView("leaders")}><span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><HlSchoolTrophy size={17} />Leaderboards</span></HellooSchoolButton>
        <HellooSchoolButton ghost testid="school-open-badges" onClick={() => setView("badges")}><span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}><HlSchoolMedal size={17} />Badges ({kid.badges.length})</span></HellooSchoolButton>
      </div>
      {err ? <div data-testid="school-error" style={{ color: T.negative || "#c62828", fontSize: 13, marginTop: 10 }}>{err}</div> : null}
    </div>;
  } else if (view === "play" && round) body = <HellooSchoolPlay round={round} onQuit={back} onDone={(r) => { setDone({ round: { ...r.round, kidId }, badges: r.badges || [] }); setView("result"); if (r.badges && r.badges.length) loadKids(); }} />;
  else if (view === "result" && done && kid) body = <HellooSchoolResult round={done.round} badges={done.badges} kid={kid} onShare={share} onHome={() => { setView("home"); loadHome(kidId); }} />;
  else if (view === "leaders" && kid) body = <HellooSchoolLeaders kid={kid} />;
  else if (view === "badges" && kid) { const have = new Map(kid.badges.map((b) => [b.key, b])); body = <div data-testid="school-badges" style={{ padding: "4px 16px 30px" }}><HellooCard>{((about && about.badges) || []).map((b, i) => { const got = have.get(b.key); return <div key={b.key} data-testid={got ? "school-badge-got" : "school-badge"} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderTop: i ? `1px solid ${T.line}` : "none", opacity: got ? 1 : 0.45 }}><HlSchoolMedal size={24} color={got ? "#b7791f" : T.inkFaint} /><span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 14.5, fontWeight: 800, color: T.ink }}>{b.name}</span><span style={{ display: "block", fontSize: 12.5, color: T.inkSoft }}>{b.words}</span></span>{got ? <HlSchoolCheck size={18} color="#2e7d32" /> : null}</div>; })}</HellooCard></div>; }
  else if (view === "vs" && vs) body = <div data-testid="school-vs" style={{ padding: "4px 16px 30px" }}><div style={{ fontSize: 13, color: T.inkSoft, margin: "0 4px 8px" }}>{vs.subjectName} challenge · {vs.code}</div><HellooCard>{vs.sides.map((s, i) => <div key={i} data-testid="school-vs-side" style={{ display: "flex", alignItems: "center", gap: 11, padding: "12px 14px", borderTop: i ? `1px solid ${T.line}` : "none", background: s.mine ? T.accentSoft : "transparent" }}><HellooAppFace name={s.name} size={36} /><span style={{ flex: 1 }}><span style={{ display: "block", fontSize: 14.5, fontWeight: 800, color: T.ink }}>{s.name}{s.mine ? " (you)" : ""}{vs.leader === s.name ? " 🏆" : ""}</span><span style={{ display: "block", fontSize: 12, color: T.inkSoft }}>{s.classLevel ? `Class ${s.classLevel}` : ""}</span></span><span style={{ fontSize: 15, fontWeight: 900, color: T.ink }}>{s.done ? `${s.correct}/${s.total}` : "playing…"}</span></div>)}</HellooCard>{vs.sides.length < 2 ? <div style={{ fontSize: 13, color: T.inkSoft, margin: "10px 4px" }}>No friend has played it yet.</div> : null}</div>;

  return <HellooScreen><HellooTop left={<NavBackButton onClick={back} />} title={titles[view] || "Question Centre"} subtitle={view === "kids" ? "GLOOBAL School" : undefined} /><div data-testid="school" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>{body}</div></HellooScreen>;
}
