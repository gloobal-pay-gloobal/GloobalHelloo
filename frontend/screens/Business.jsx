// frontend/screens/Business.jsx
//
// BUSINESS CHAT — the two-way Helloo Business API (29 Dec 2026; server:
// gloobalv3 server/lib/hellooBusiness.js). The founder: "Can we build our own
// two way Helloo business API, keep them [OpenBSP] as reference."
//
// From Me → Business chat (on a shop's side), the owner chooses who answers
// the shop's chats (the team, the shop's own system first, or the system
// only), connects that system (a key, a web address for new messages, what
// to send, every delivery listed), adds a team by GLOOBAL ID, and works the
// shop inbox: chats waiting for a person, taken, answered, given back.
// A team member opens the same inbox from their own Me (Shop inbox).
//
// GLOOBAL's rules are the server's, and the screens say them: no customer's
// number, ever; the system replies only where the customer started; the
// assistant is always labelled; a person's reply carries their first name.
import { useState as useStateHB, useEffect as useEffectHB, useRef as useRefHB } from "react";
import { Bot as HbBot, Webhook as HbHook, KeyRound as HbKey, Code2 as HbCode, Hand as HbHand, Inbox as HbInbox, StickyNote as HbNote, Plug as HbPlug, RotateCcw as HbGiveBack, CircleDot as HbDot } from "lucide-react";

var HB_SYSTEM = "#0E7490";
var HB_WAIT = "#D97706";
var HB_MONO = "ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";
var HB_HUES = ["#DB2777", "#2563EB", "#16A34A", "#7C3AED", "#EA580C", "#0891B2", "#B45309"];
var HB_MODE_TEXT = { people: "You and your team", first: "Your system first, then your team", only: "Your system only" };
var HB_REASON = { asked: "Asked to talk to someone", money: "About money — a refund or a payment", no_answer: "Your system left them unanswered", system: "Your system handed it over" };
var HB_EVENT_TEXT = { "message.received": "message.received", "payment.received": "payment.received", "chat.handed_over": "chat.handed_over", "chat.taken": "chat.taken", "chat.given_back": "chat.given_back", ping: "ping (test)" };

function hbHue(s) { let h = 0; for (const ch of String(s || "")) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return HB_HUES[h % HB_HUES.length]; }
function hbClock(at) { if (!at) return ""; const d = new Date(at); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; }
function hbAgo(at) { if (!at) return ""; const m = Math.max(0, Math.round((Date.now() - new Date(at).getTime()) / 60000)); return m < 1 ? "now" : m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} d`; }
function hbMoney(amount, currency) { return typeof hellooMoneyText === "function" ? hellooMoneyText(amount, currency) : `${amount} ${currency || ""}`.trim(); }
function hbErr(e) { return (e && e.message) || "Couldn't do that just now."; }

function HbPage({ title, subtitle, onBack, right, children, testid, foot, bodyRef }) {
  return <div data-testid={testid} style={{ position: "absolute", inset: 0, zIndex: 70 }}><HellooScreen><HellooTop left={<NavBackButton onClick={onBack} />} title={title} subtitle={subtitle} right={right} /><div ref={bodyRef} style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "2px 16px 28px", display: "flex", flexDirection: "column", gap: 14 }}>{children}</div>{foot}</HellooScreen></div>;
}
function HbLabel({ children }) {
  return <div style={{ fontSize: 11, fontWeight: 800, color: T.inkSoft, textTransform: "uppercase", letterSpacing: 0.8, margin: "4px 4px -6px" }}>{children}</div>;
}
function HbNoteText({ Icon = HlLock, children }) {
  return <div style={{ display: "flex", gap: 9, alignItems: "flex-start", padding: "2px 6px", fontSize: 12, lineHeight: 1.5, color: T.inkSoft }}><Icon size={15} color={T.inkFaint} style={{ flexShrink: 0, marginTop: 2 }} /><span>{children}</span></div>;
}
function HbProblem({ text }) {
  return text ? <div role="alert" style={{ padding: "9px 12px", borderRadius: 12, background: T.negativeSoft, color: T.negative, fontSize: 12.5, fontWeight: 700, lineHeight: 1.4 }}>{text}</div> : null;
}
function HbLoading() {
  return <div style={{ padding: 30, textAlign: "center", color: T.inkSoft, fontSize: 13, fontWeight: 700 }}>Loading…</div>;
}
// Who is answering a chat: the shop's system, nobody yet, or a person.
function HbTag({ state, by }) {
  const t = state === "waiting" ? { c: HB_WAIT, Icon: HbHand, text: "Waiting for a person" } : state === "person" ? { c: T.accent, Icon: HlUser, text: by || "A person" } : { c: HB_SYSTEM, Icon: HbBot, text: "Your system" };
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "3px 8px", borderRadius: 999, background: t.c + "18", color: t.c, fontSize: 10.5, fontWeight: 800, whiteSpace: "nowrap" }}><t.Icon size={11} />{t.text}</span>;
}
function HbAvatar({ name, size = 42 }) {
  return <span style={{ width: size, height: size, borderRadius: "50%", flexShrink: 0, background: hbHue(name), color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: size * 0.4, fontFamily: T.fontDisplay }}>{String(name || "?").charAt(0).toUpperCase()}</span>;
}
function HbCodeCard({ title, children }) {
  return <HellooCard style={{ padding: 14 }}><div style={{ fontSize: 13.5, fontWeight: 800, color: T.ink, marginBottom: 9 }}>{title}</div><pre style={{ margin: 0, padding: 12, borderRadius: 14, background: "#0F172A", color: "#E2E8F0", fontFamily: HB_MONO, fontSize: 10.5, lineHeight: 1.55, whiteSpace: "pre", overflowX: "auto", WebkitOverflowScrolling: "touch" }}>{children}</pre></HellooCard>;
}
function HbField({ value, onChange, placeholder, mono = false, testid, Icon }) {
  return <label style={{ display: "flex", alignItems: "center", gap: 8, background: T.surfaceAlt, borderRadius: 12, padding: "0 12px", minWidth: 0 }}>{Icon ? <Icon size={14} color={T.inkSoft} style={{ flexShrink: 0 }} /> : null}<input data-testid={testid} value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} autoCapitalize="off" autoCorrect="off" spellCheck={false} style={{ flex: 1, minWidth: 0, height: 42, border: "none", background: "none", outline: "none", fontFamily: mono ? HB_MONO : T.fontBody, fontSize: mono ? 11.5 : 14, color: T.ink }} /></label>;
}
function hbConnected(b) { return Boolean(b && b.key && b.webhookUrl); }

// ── 1. THE SHOP'S BUSINESS CHAT ──────────────────────────────────────────
function HbHome({ b, go, onClose }) {
  const stat = (n, label) => <div style={{ flex: 1, minWidth: 0, background: "rgba(255,255,255,0.14)", borderRadius: 14, padding: "9px 10px" }}><div style={{ fontSize: 19, fontWeight: 800, fontFamily: T.fontDisplay }}>{n}</div><div style={{ fontSize: 10.5, fontWeight: 700, color: "rgba(255,255,255,0.8)", lineHeight: 1.3 }}>{label}</div></div>;
  const on = hbConnected(b);
  const pill = !b.key ? "Not connected" : !b.webhookUrl ? "Add web address" : b.lastDelivery && !b.lastDelivery.ok ? "Last delivery failed" : "Connected";
  return <HbPage testid="biz-home" title="Business chat" subtitle={b.shop.name} onBack={onClose}>
    <div style={{ position: "relative", borderRadius: 24, background: T.gradWallet, color: "#fff", padding: 16, overflow: "hidden", boxShadow: "0 14px 30px rgba(40,20,80,0.25)", flexShrink: 0 }}>
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 6, fontSize: 10.5, fontWeight: 800, letterSpacing: 1.1, textTransform: "uppercase", color: "rgba(255,255,255,0.78)" }}><span style={{ whiteSpace: "nowrap" }}>Answering now</span><span data-testid="biz-connected" style={{ display: "inline-flex", alignItems: "center", gap: 5, background: "rgba(255,255,255,0.18)", padding: "3px 8px", borderRadius: 999, letterSpacing: 0.3, whiteSpace: "nowrap" }}><span style={{ width: 7, height: 7, borderRadius: "50%", background: on && pill === "Connected" ? "#4ADE80" : "#FBBF24" }} />{pill}</span></div>
      <div data-testid="biz-mode-now" style={{ fontSize: 20, fontWeight: 800, fontFamily: T.fontDisplay, marginTop: 8, lineHeight: 1.25 }}>{HB_MODE_TEXT[b.mode] || HB_MODE_TEXT.people}</div>
      <div style={{ display: "flex", gap: 8, marginTop: 14 }}>{stat(String(b.stats.chatsToday), "chats today")}{stat(String(b.stats.bySystemToday), "replies by your system")}{stat(String(b.stats.waiting), "waiting for a person")}</div>
    </div>
    <HellooCard>
      <HellooRow first Icon={HbBot} color={HB_SYSTEM} title="Who answers" value={b.mode === "first" ? "System first" : b.mode === "only" ? "System only" : "You and team"} onPress={() => go("answer")} />
      <HellooRow Icon={HbPlug} color="#16A34A" title="Your system" value={on ? "Connected" : b.key ? "Add web address" : "Not set up"} onPress={() => go("connect")} />
      <HellooRow Icon={HlUsers} color="#7C3AED" title="Team" value={b.team.length ? `${b.team.length} ${b.team.length === 1 ? "person" : "people"}` : "Just you"} onPress={() => go("team")} />
      <HellooRow Icon={HbInbox} color={HB_WAIT} title="Shop inbox" value={b.stats.waiting ? `${b.stats.waiting} waiting` : ""} onPress={() => go("inbox")} />
    </HellooCard>
    <HellooCard><HellooRow first Icon={HbCode} color="#0F172A" title="API guide" value="For your developer or AI" onPress={() => go("docs")} /></HellooCard>
    <HbNoteText>Your system sees a customer's Helloo name and their messages — never their number. It can only reply in chats a customer started with {b.shop.name}.</HbNoteText>
  </HbPage>;
}

// ── 2. WHO ANSWERS ───────────────────────────────────────────────────────
function HbAnswer({ b, onSave, onBack, go }) {
  const [problem, setProblem] = useStateHB("");
  const save = (changes) => { setProblem(""); onSave(changes).catch((e) => setProblem(hbErr(e))); };
  const choice = (key, Icon, color, title, note) => { const on = b.mode === key; return <button key={key} type="button" data-testid={`biz-mode-${key}`} aria-pressed={on} onClick={() => save({ mode: key })} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, textAlign: "left", padding: 14, borderRadius: 18, border: on ? `2px solid ${T.accent}` : `1px solid ${T.line}`, background: on ? T.accentSoft : T.surface, cursor: "pointer", fontFamily: T.fontBody }}><span style={{ width: 40, height: 40, borderRadius: 13, background: color + "1A", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><Icon size={19} color={color} /></span><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14, color: T.ink }}>{title}</b><span style={{ display: "block", fontSize: 12, color: T.inkSoft, marginTop: 2, lineHeight: 1.4 }}>{note}</span></span><span style={{ width: 20, height: 20, borderRadius: "50%", border: `2px solid ${on ? T.accent : T.line}`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{on ? <span style={{ width: 10, height: 10, borderRadius: "50%", background: T.accent }} /> : null}</span></button>; };
  const h = b.handover;
  return <HbPage testid="biz-answer" title="Who answers" subtitle={b.shop.name} onBack={onBack}>
    <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
      {choice("people", HlUsers, "#7C3AED", "You and your team", "Every chat is answered in Helloo, as now.")}
      {choice("first", HbBot, HB_SYSTEM, "Your system first", "Your server or AI answers. A person takes over when it's needed.")}
      {choice("only", HbCode, "#0F172A", "Your system only", "For order updates and receipts. Nobody answers by hand.")}
    </div>
    <HbProblem text={problem} />
    {problem && !b.key ? <HellooSecondary Icon={HbKey} onClick={() => go("connect")}>Connect your system</HellooSecondary> : null}
    <HbLabel>Hand over to a person when</HbLabel>
    <HellooCard>
      <HellooToggleRow first testid="biz-rule-ask" Icon={HbHand} color={HB_WAIT} title="The customer asks for one" note="“talk to someone”, “human”, in Hindi too" on={h.ask} onChange={(v) => save({ handover: { ask: v } })} />
      <HellooToggleRow Icon={HlRetry} color="#DC2626" title="Your system can't answer" note="They write three times with no reply" on={h.stuck} onChange={(v) => save({ handover: { stuck: v } })} />
      <HellooToggleRow Icon={HlWallet} color="#16A34A" title="Money is involved" note="A refund, a wrong payment, a dispute" on={h.money} onChange={(v) => save({ handover: { money: v } })} />
    </HellooCard>
    <HbLabel>What customers see</HbLabel>
    <HellooCard style={{ padding: 14 }}>
      <div style={{ maxWidth: "82%", background: T.surfaceAlt, borderRadius: "18px 18px 18px 6px", padding: "9px 12px", fontSize: 13.5, color: T.ink, lineHeight: 1.4 }}>Yes! It's ready now. Shall I add one?</div>
      <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 6, fontSize: 11, fontWeight: 800, color: HB_SYSTEM }}><HbBot size={13} />{b.shop.name}'s assistant</div>
      <div style={{ fontSize: 11.5, color: T.inkSoft, marginTop: 10, lineHeight: 1.45 }}>Always shown. People always know when it isn't a person, and can ask for one.</div>
    </HellooCard>
  </HbPage>;
}

// ── 3. CONNECT YOUR SYSTEM ──────────────────────────────────────────────
function HbConnect({ b, onSave, onReload, onBack, go, onToast }) {
  const [url, setUrl] = useStateHB(b.webhookUrl || "");
  const [fresh, setFresh] = useStateHB(null);
  const [signing, setSigning] = useStateHB("");
  const [busy, setBusy] = useStateHB("");
  const [test, setTest] = useStateHB(null);
  const [problem, setProblem] = useStateHB("");
  const [asking, setAsking] = useStateHB(false);
  const copy = (text, what) => { try { navigator.clipboard.writeText(text); if (onToast) onToast(`${what} copied`); } catch (e) { /* the text is on screen */ } };
  const run = (what, fn) => { setBusy(what); setProblem(""); return fn().catch((e) => setProblem(hbErr(e))).finally(() => setBusy("")); };
  const changed = url.trim() !== (b.webhookUrl || "");
  const makeKey = () => run("key", () => hellooBizApi.newKey().then((r) => { setFresh(r.key); return onReload(); }));
  const box = (children, testid) => <div data-testid={testid} style={{ display: "flex", alignItems: "center", gap: 8, background: T.surfaceAlt, borderRadius: 12, padding: "10px 12px", fontFamily: HB_MONO, fontSize: 11.5, color: T.ink, minWidth: 0 }}>{children}</div>;
  const copyBtn = (text, what) => <button type="button" aria-label={`Copy ${what}`} onClick={() => copy(text, what)} style={{ width: 36, height: 36, margin: "-9px -8px -9px 0", border: "none", borderRadius: 10, background: "none", padding: 0, cursor: "pointer", color: T.accent, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}><HlCopy size={16} /></button>;
  const log = (d) => { const ok = d.status === "ok"; const failed = d.status === "failed"; return <div key={d.id} data-testid="biz-delivery" style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", borderTop: `1px solid ${T.line}`, fontSize: 12 }}><span style={{ color: T.inkFaint, fontWeight: 700, width: 38 }}>{hbClock(d.at)}</span><span style={{ flex: 1, minWidth: 0, fontFamily: HB_MONO, fontSize: 11, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{HB_EVENT_TEXT[d.event] || d.event}</span><span style={{ padding: "2px 7px", borderRadius: 999, fontSize: 10.5, fontWeight: 800, background: ok ? T.positiveSoft : T.negativeSoft, color: ok ? T.positive : T.negative }}>{d.code || "—"}</span>{ok && d.tries > 1 ? <span style={{ fontSize: 10.5, fontWeight: 700, color: T.positive }}>retried ✓</span> : !ok && !failed ? <span style={{ fontSize: 10.5, fontWeight: 700, color: HB_WAIT }}>trying again</span> : failed ? <span style={{ fontSize: 10.5, fontWeight: 700, color: T.negative }}>gave up</span> : null}</div>; };
  return <HbPage testid="biz-connect" title="Connect your system" subtitle={b.shop.name} onBack={onBack}>
    <HbProblem text={problem} />
    <HbLabel>Your key</HbLabel>
    <HellooCard style={{ padding: 14, display: "flex", flexDirection: "column", gap: 9 }}>
      {fresh ? <>
        <div style={{ padding: "9px 11px", borderRadius: 12, background: "#FEF3C7", color: "#78350F", fontSize: 12, fontWeight: 700, lineHeight: 1.4 }}>Copy these now and keep them on your server. The secret key is not shown again.{b.mode === "people" ? " Next: add your web address below, then choose “Your system first” in Who answers." : ""}</div>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: T.inkSoft }}>Secret key</div>
        {box(<><span data-testid="biz-secret" style={{ flex: 1, minWidth: 0, wordBreak: "break-all" }}>{fresh.secret}</span>{copyBtn(fresh.secret, "Secret key")}</>)}
        <div style={{ fontSize: 11.5, fontWeight: 700, color: T.inkSoft }}>Signing secret</div>
        {box(<><span style={{ flex: 1, minWidth: 0, wordBreak: "break-all" }}>{fresh.signingSecret}</span>{copyBtn(fresh.signingSecret, "Signing secret")}</>)}
      </> : b.key ? <>
        <div style={{ fontSize: 11.5, fontWeight: 700, color: T.inkSoft }}>Shop ID</div>
        {box(<><span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis" }}>{b.key.id}</span>{copyBtn(b.key.id, "Shop ID")}</>, "biz-key-id")}
        <div style={{ fontSize: 11.5, fontWeight: 700, color: T.inkSoft }}>Secret key</div>
        {box(<><span style={{ flex: 1, letterSpacing: 2 }}>••••••••••••••••</span><span style={{ fontFamily: T.fontBody, fontSize: 10.5, fontWeight: 700, color: T.inkFaint }}>shown once</span></>)}
        <div style={{ fontSize: 11.5, fontWeight: 700, color: T.inkSoft }}>Signing secret</div>
        {signing ? box(<><span style={{ flex: 1, minWidth: 0, wordBreak: "break-all" }}>{signing}</span>{copyBtn(signing, "Signing secret")}</>) : <button type="button" onClick={() => run("sign", () => hellooBizApi.signingSecret().then((r) => setSigning(r.signingSecret || "")))} style={{ alignSelf: "flex-start", minHeight: 36, display: "inline-flex", alignItems: "center", gap: 6, border: `1px solid ${T.line}`, borderRadius: 999, background: T.surface, padding: "0 14px", color: T.accent, fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}><HlEye size={15} />{busy === "sign" ? "Showing…" : "Show signing secret"}</button>}
      </> : <div style={{ fontSize: 12.5, color: T.inkSoft, lineHeight: 1.45 }}>Your system signs in to Helloo with a key. Make one, and keep it on your server — never in an app or a web page.</div>}
      <HellooSecondary Icon={HbKey} onClick={() => { if (b.key) setAsking(true); else makeKey(); }}>{busy === "key" ? "Making…" : b.key ? "Make a new key" : "Make your key"}</HellooSecondary>
    </HellooCard>
    <HbLabel>Where Helloo sends new messages</HbLabel>
    <HellooCard style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <HbField testid="biz-webhook" Icon={HbHook} value={url} onChange={setUrl} placeholder="https://your-server.com/helloo" mono />
      <div style={{ display: "flex", gap: 8 }}>
        <div style={{ flex: 1, opacity: changed ? 1 : 0.55 }}><HellooSecondary onClick={() => { if (changed) run("url", () => onSave({ webhookUrl: url.trim() }).then(() => onToast && onToast(url.trim() ? "Web address saved" : "Web address removed"))); }}>{busy === "url" ? "Saving…" : changed ? "Save" : "Saved"}</HellooSecondary></div>
        <div style={{ flex: 1 }}><HellooPrimary Icon={HlSend} disabled={!url.trim() || !b.key || busy === "test"} onClick={() => run("test", () => (changed ? onSave({ webhookUrl: url.trim() }) : Promise.resolve()).then(() => hellooBizApi.test()).then((r) => { setTest(r.test); return onReload(); }))}>{busy === "test" ? "Sending…" : "Send test"}</HellooPrimary></div>
      </div>
      <div data-testid="biz-test-result" style={{ fontSize: 12, fontWeight: 700, lineHeight: 1.35, color: test ? (test.ok ? T.positive : T.negative) : T.inkSoft }}>{test ? (test.ok ? `✓ Your system answered ${test.code} in ${test.ms} ms` : `✗ ${test.code ? `Your system answered ${test.code}` : test.error || "No answer"}`) : b.lastDelivery ? `Last delivery ${b.lastDelivery.ok ? "✓" : "✗"} ${hbAgo(b.lastDelivery.at)} ago` : "Nothing sent yet"}</div>
      <div style={{ fontSize: 11.5, color: T.inkSoft, lineHeight: 1.45 }}>Every delivery is signed with your signing secret (X-Helloo-Signature), so your system knows it came from Helloo. A failed one is tried again for a day.</div>
    </HellooCard>
    <HbLabel>Send me</HbLabel>
    <HellooCard>
      <HellooToggleRow first Icon={HlChat} title="New messages" note="Text, photos, voice notes" on={b.events.message} onChange={(v) => onSave({ events: { message: v } })} />
      <HellooToggleRow Icon={HlWallet} color="#16A34A" title="Payments in the chat" note="With the GLOOBAL reference" on={b.events.payment} onChange={(v) => onSave({ events: { payment: v } })} />
      <HellooToggleRow Icon={HbHand} color={HB_WAIT} title="Handed over and taken" note="When a person takes a chat, or gives it back" on={b.events.handover} onChange={(v) => onSave({ events: { handover: v } })} />
    </HellooCard>
    <HbLabel>Recent deliveries</HbLabel>
    <HellooCard>
      {(b.deliveries || []).length ? <><div style={{ padding: "11px 14px 6px", fontSize: 12, fontWeight: 800, color: T.ink }}>Latest</div>{b.deliveries.map(log)}</> : <div style={{ padding: 14, fontSize: 12.5, color: T.inkSoft }}>Nothing sent yet.</div>}
    </HellooCard>
    <HellooCard><HellooRow first Icon={HbCode} color="#0F172A" title="API guide" value="Examples" onPress={() => go("docs")} /></HellooCard>
    {asking ? <HellooSheet label="Make a new key" onClose={() => setAsking(false)}><div style={{ fontSize: 16, fontWeight: 800, color: T.ink }}>Make a new key?</div><div style={{ fontSize: 13, color: T.inkSoft, lineHeight: 1.5, margin: "6px 0 16px" }}>The key your system uses now stops working at once. Put the new one on your server straight away, or {b.shop.name} stops answering.</div><div style={{ display: "flex", gap: 10 }}><div style={{ flex: 1 }}><HellooSecondary onClick={() => setAsking(false)}>Keep this one</HellooSecondary></div><div style={{ flex: 1 }}><HellooPrimary color={T.negative} onClick={() => { setAsking(false); makeKey(); }}>Make new key</HellooPrimary></div></div></HellooSheet> : null}
  </HbPage>;
}

// ── 4. TEAM ─────────────────────────────────────────────────────────────
function HbTeam({ b, onChange, onBack, onToast }) {
  const [id, setId] = useStateHB("");
  const [busy, setBusy] = useStateHB(false);
  const [problem, setProblem] = useStateHB("");
  const add = () => { if (!id.trim()) return; setBusy(true); setProblem(""); hellooBizApi.addTeam(id.trim()).then((r) => { onChange(r.business); setId(""); if (onToast) onToast("Added to your team"); }).catch((e) => setProblem(hbErr(e))).finally(() => setBusy(false)); };
  const remove = (p) => hellooBizApi.removeTeam(p.id).then((r) => onChange(r.business)).catch((e) => setProblem(hbErr(e)));
  const row = (name, role, note, you, onRemove, key) => <div key={key || name} data-testid="biz-team-row" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderTop: you ? "none" : `1px solid ${T.line}` }}><HbAvatar name={name} size={40} /><div style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14, color: T.ink }}>{name}</b><span style={{ display: "block", fontSize: 11.5, color: T.inkSoft, marginTop: 2 }}>{note}</span></div><span style={{ padding: "4px 9px", borderRadius: 999, background: you ? T.accentSoft : T.surfaceAlt, color: you ? T.accent : T.inkSoft, fontSize: 11, fontWeight: 800 }}>{role}</span>{onRemove ? <button type="button" aria-label={`Remove ${name}`} onClick={onRemove} style={{ width: 36, height: 36, margin: "-6px -10px -6px -4px", border: "none", borderRadius: "50%", background: "none", padding: 0, cursor: "pointer", color: T.inkFaint, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><HlX size={17} /></button> : null}</div>;
  return <HbPage testid="biz-team" title="Team" subtitle={b.shop.name} onBack={onBack}>
    <HellooCard>
      {row("You", "Owner", "Everything, and the keys", true)}
      {b.team.map((p) => row(p.name, "Answers", "Answers chats in the shop inbox", false, () => remove(p), p.id))}
    </HellooCard>
    <HbLabel>Add someone</HbLabel>
    <HellooCard style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10 }}>
      <HbField testid="biz-team-id" value={id} onChange={setId} placeholder="Their GLOOBAL ID" mono />
      <HellooPrimary Icon={HlUserPlus} disabled={!id.trim() || busy} onClick={add}>{busy ? "Adding…" : "Add to team"}</HellooPrimary>
      <HbProblem text={problem} />
    </HellooCard>
    <HbNoteText Icon={HlInfo}>Customers see the shop's name with the first name of whoever answers — “Priya · {b.shop.name}”. Your team works on their own phones from Me → Shop inbox, and never sees a customer's number either.</HbNoteText>
  </HbPage>;
}

// ── 5. THE SHOP INBOX ───────────────────────────────────────────────────
function HbInboxPage({ shopName, teamShop, mode, onBack, onOpen }) {
  const [tab, setTab] = useStateHB("waiting");
  const [chats, setChats] = useStateHB(null);
  const [all, setAll] = useStateHB([]);
  const [problem, setProblem] = useStateHB("");
  const [round, setRound] = useStateHB(0);
  useEffectHB(() => { let live = true; hellooBizApi.inbox("", teamShop).then((r) => { if (live) setAll(r.chats || []); }).catch(() => {}); return () => { live = false; }; }, [teamShop, round]);
  useEffectHB(() => { let live = true; setChats(null); setProblem(""); hellooBizApi.inbox(tab === "all" ? "" : tab, teamShop).then((r) => { if (live) setChats(r.chats || []); }).catch((e) => { if (live) { setChats([]); setProblem(hbErr(e)); } }); return () => { live = false; }; }, [tab, teamShop, round]);
  const count = (k) => all.filter((c) => c.handler === k).length;
  return <HbPage testid="biz-inbox" title="Shop inbox" subtitle={shopName} onBack={onBack}>
    <div style={{ display: "flex", gap: 7, overflowX: "auto", margin: "0 -16px", padding: "0 16px 2px", flexShrink: 0 }}>
      <HellooChip on={tab === "waiting"} count={count("waiting")} onClick={() => setTab("waiting")}>Waiting</HellooChip>
      {mode !== "people" ? <HellooChip on={tab === "system"} count={count("system")} onClick={() => setTab("system")}>Your system</HellooChip> : null}
      <HellooChip on={tab === "person"} count={count("person")} onClick={() => setTab("person")}>Taken</HellooChip>
      <HellooChip on={tab === "all"} onClick={() => setTab("all")}>All</HellooChip>
    </div>
    {problem ? <><HbProblem text={`The inbox didn't load: ${problem}`} /><HellooSecondary Icon={HlRetry} onClick={() => setRound(round + 1)}>Try again</HellooSecondary></> : chats === null ? <HbLoading /> : chats.length ? <HellooCard>{chats.map((c, i) => <button key={c.chat} type="button" data-testid="biz-chat-row" onClick={() => onOpen(c)} className="v2-tap" style={{ width: "100%", display: "flex", gap: 12, alignItems: "flex-start", padding: "12px 14px", border: "none", borderTop: i ? `1px solid ${T.line}` : "none", background: "none", textAlign: "left", cursor: "pointer", fontFamily: T.fontBody }}><HbAvatar name={c.customer.name} /><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "flex", alignItems: "baseline", gap: 8 }}><b style={{ flex: 1, minWidth: 0, fontSize: 14, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.customer.name}</b><span style={{ fontSize: 11, fontWeight: 700, color: c.handler === "waiting" ? HB_WAIT : T.inkFaint }}>{hbClock(c.last.at)}</span></span><span style={{ display: "block", fontSize: 12.5, color: T.inkSoft, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{c.last.fromShop ? "You: " : ""}{c.last.text}</span><span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 6 }}>{mode === "people" && c.handler === "system" ? null : <HbTag state={c.handler} by={c.person} />}{c.handler === "waiting" && c.since ? <span style={{ fontSize: 10.5, fontWeight: 700, color: HB_WAIT }}>{hbAgo(c.since)}</span> : null}</span></span></button>)}</HellooCard> : <div data-testid="biz-inbox-empty" style={{ padding: "26px 10px", textAlign: "center", fontSize: 13, color: T.inkSoft, lineHeight: 1.5 }}>{tab === "waiting" ? "Nobody is waiting for a person." : "No chats here yet."}</div>}
    <HbNoteText Icon={HbHand}>“Waiting” chats were handed over by your system — the customer asked for a person, or it couldn't answer. Whoever takes one first answers it.</HbNoteText>
  </HbPage>;
}

// ── 6. ONE CHAT, AS THE SHOP SEES IT ────────────────────────────────────
function HbThread({ row, shopName, teamShop, onBack, onToast }) {
  const [data, setData] = useStateHB(null);
  const [text, setText] = useStateHB("");
  const [noting, setNoting] = useStateHB(false);
  const [busy, setBusy] = useStateHB(false);
  const [problem, setProblem] = useStateHB("");
  const end = useRefHB(null);
  const load = () => hellooBizApi.chat(row.chat, teamShop).then((r) => setData(r)).catch((e) => setProblem(hbErr(e)));
  useEffectHB(() => { load(); const t = setInterval(load, 8000); return () => clearInterval(t); }, [row.chat]);
  useEffectHB(() => { if (end.current) end.current.scrollIntoView({ block: "end" }); }, [data && data.messages.length, data && data.notes.length]);
  const act = (what, body) => { setBusy(true); setProblem(""); return hellooBizApi.act(row.chat, what, body, teamShop).then(() => load()).catch((e) => setProblem(hbErr(e))).finally(() => setBusy(false)); };
  const send = () => { const t = text.trim(); if (!t) return; act(noting ? "note" : "reply", { text: t }).then(() => { setText(""); if (noting) { setNoting(false); if (onToast) onToast("Note added for your team"); } }); };
  const c = data && data.chat;
  const mine = Boolean(data && data.mine);
  const canWrite = mine || noting;
  const them = (m) => <div key={m.id} style={{ alignSelf: "flex-start", maxWidth: "80%" }}><div style={{ background: T.surface, boxShadow: T.shadowCard, borderRadius: "18px 18px 18px 6px", padding: "9px 12px", fontSize: 13.5, color: T.ink, lineHeight: 1.4 }}>{m.kind === "payment" && m.payment ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontWeight: 800, color: T.positive }}><HlCheck size={15} />Paid {hbMoney(m.payment.amount, m.payment.currency)}</span> : m.text || (m.kind === "voice" ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: T.inkSoft }}><HlMic size={15} />Voice note — open the chat in Helloo to play</span> : m.kind === "photo" ? <span style={{ display: "inline-flex", alignItems: "center", gap: 6, color: T.inkSoft }}><HlImage size={15} />Photo</span> : m.kind)}</div><div style={{ fontSize: 10.5, color: T.inkFaint, marginTop: 3, paddingLeft: 4 }}>{hbClock(m.at)}</div></div>;
  const us = (m) => { const sys = m.by && m.by.kind === "system"; return <div key={m.id} style={{ alignSelf: "flex-end", maxWidth: "80%" }}><div style={{ background: sys ? HB_SYSTEM + "16" : T.gradButton, color: sys ? T.ink : "#fff", border: sys ? `1px solid ${HB_SYSTEM}33` : "none", borderRadius: "18px 18px 6px 18px", padding: "9px 12px", fontSize: 13.5, lineHeight: 1.4 }}>{m.ask ? <b style={{ display: "block" }}>Asked to be paid <span style={{ whiteSpace: "nowrap" }}>{hbMoney(m.ask.amount, m.ask.currency)}</span></b> : null}{m.ask ? m.ask.note : m.text}</div><div style={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 4, fontSize: 10.5, fontWeight: 700, color: sys ? HB_SYSTEM : T.inkSoft, marginTop: 3, paddingRight: 4 }}>{sys ? <><HbBot size={11} />Your system</> : m.by && m.by.name ? m.by.name : "The shop"} · {hbClock(m.at)}</div></div>; };
  const foot = <div style={{ flexShrink: 0, padding: "8px 12px calc(10px + env(safe-area-inset-bottom, 0px))", borderTop: `1px solid ${T.line}`, background: T.bg, display: "flex", gap: 8, alignItems: "center" }}><button type="button" aria-label={noting ? "Back to replying" : "Note to your team"} aria-pressed={noting} onClick={() => setNoting(!noting)} style={{ width: 40, height: 40, borderRadius: "50%", border: noting ? "2px solid #B45309" : "none", background: "#FEF3C7", color: "#B45309", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, cursor: "pointer" }}><HbNote size={17} /></button><input data-testid="biz-reply-input" value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") send(); }} disabled={!canWrite || busy} placeholder={noting ? "Note to your team…" : mine ? `Reply as ${shopName}…` : "Take over to reply"} style={{ flex: 1, minWidth: 0, height: 42, borderRadius: 21, border: `1px solid ${noting ? "#EAB308" : T.line}`, background: canWrite ? (noting ? "#FEFCE8" : T.surface) : T.surfaceAlt, padding: "0 14px", fontSize: 14, fontFamily: T.fontBody, color: T.ink, outline: "none" }} /><button type="button" aria-label="Send" onClick={send} disabled={!canWrite || busy || !text.trim()} style={{ width: 42, height: 42, borderRadius: "50%", border: "none", background: canWrite && text.trim() ? T.gradButton : T.gradButtonDisabled, color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, cursor: canWrite ? "pointer" : "default" }}><HlSend size={17} /></button></div>;
  const stick = (inner) => <div style={{ position: "sticky", top: -2, zIndex: 2, margin: "-2px -16px 0", padding: "2px 16px 6px", background: HT.screenBg || T.bg, flexShrink: 0 }}>{inner}</div>;
  const banner = !c ? null : mine
    ? <div data-testid="biz-mine" style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 16, background: T.accentSoft, flexShrink: 0 }}><HlUser size={18} color={T.accent} style={{ flexShrink: 0 }} /><span style={{ flex: 1, fontSize: 12.5, fontWeight: 700, color: T.ink, lineHeight: 1.35 }}>You're answering. Your system is paused in this chat.</span><button type="button" data-testid="biz-give-back" disabled={busy} onClick={() => act("give-back")} style={{ display: "inline-flex", alignItems: "center", gap: 5, border: "none", borderRadius: 999, background: T.surface, color: HB_SYSTEM, padding: "7px 10px", fontSize: 11.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, whiteSpace: "nowrap" }}><HbGiveBack size={13} />Give back</button></div>
    : c.handler === "person" ? <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 16, background: T.surfaceAlt, flexShrink: 0 }}><HlUser size={18} color={T.inkSoft} style={{ flexShrink: 0 }} /><span style={{ flex: 1, fontSize: 12.5, fontWeight: 700, color: T.ink }}>{c.person} is answering this chat.</span></div>
    : <div data-testid={c.handler === "waiting" ? "biz-waiting" : "biz-system"} style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 16, background: c.handler === "waiting" ? "#FEF3C7" : HB_SYSTEM + "14", flexShrink: 0 }}>{c.handler === "waiting" ? <HbHand size={18} color={HB_WAIT} style={{ flexShrink: 0 }} /> : <HbBot size={18} color={HB_SYSTEM} style={{ flexShrink: 0 }} />}<span style={{ flex: 1, minWidth: 0, fontSize: 12.5, fontWeight: 700, color: c.handler === "waiting" ? "#78350F" : T.ink, lineHeight: 1.35 }}>{c.handler === "waiting" ? `Waiting for a person · ${hbAgo(c.since)}` : "Your system is answering"}<span style={{ display: "block", fontWeight: 600, color: c.handler === "waiting" ? "#92400E" : T.inkSoft }}>{c.handler === "waiting" ? HB_REASON[c.reason] || "Handed to your team" : "Take over to answer yourself"}</span></span><button type="button" data-testid="biz-take-over" disabled={busy} onClick={() => act("take")} style={{ border: "none", borderRadius: 999, background: T.gradButton, color: "#fff", padding: "9px 13px", fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, whiteSpace: "nowrap" }}>Take over</button></div>;
  return <HbPage testid="biz-thread" title={(c && c.customer.name) || row.customer.name} subtitle={`Customer · messaged ${shopName}`} onBack={onBack} foot={foot}>
    {banner ? stick(banner) : null}
    <HbProblem text={problem} />
    {!data ? <HbLoading /> : <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingTop: 2 }}>
      {data.messages.map((m) => (m.from === "shop" ? us(m) : them(m)))}
      {data.notes.map((n, i) => <div key={`n${i}`} data-testid="biz-note" style={{ alignSelf: "stretch", display: "flex", gap: 8, padding: "9px 11px", borderRadius: 14, background: "#FEF9C3", border: "1px dashed #EAB308", fontSize: 12, color: "#713F12", lineHeight: 1.4 }}><HbNote size={14} style={{ flexShrink: 0, marginTop: 2 }} /><span><b>Note · only your team sees this</b> · {n.name}<br />{n.text}</span></div>)}
      <div ref={end} />
    </div>}
  </HbPage>;
}

// ── 7. THE API GUIDE ────────────────────────────────────────────────────
function HbDocs({ b, onBack }) {
  const api = (typeof GLOOBAL_API_BASE === "string" && GLOOBAL_API_BASE) || "https://gloobal-pay.onrender.com";
  const key = (b && b.key && b.key.id) || "hb_live_…";
  const tool = (t) => <span key={t} style={{ padding: "5px 9px", borderRadius: 999, background: T.surfaceAlt, fontFamily: HB_MONO, fontSize: 11, color: T.ink }}>{t}</span>;
  return <HbPage testid="biz-docs" title="API guide" subtitle="Helloo Business API · v1" onBack={onBack}>
    <HbNoteText Icon={HbDot}>Two ways: Helloo sends every new message to your web address, and your system replies with your key.</HbNoteText>
    <HbCodeCard title="1 · Your web address receives">{`POST https://your-server.com/helloo
X-Helloo-Signature: t=…,v1=…

{ "event": "message.received",
  "data": {
    "chat": "6772…",
    "customer": { "id": "cu_8f2a…",
                  "name": "Ananya Rao" },
    "handler": "system",
    "message": { "text": "Is the veg thali
                  available?" } } }`}</HbCodeCard>
    <HbCodeCard title="2 · Your system replies">{`POST ${api}/api/business/v1/messages
Authorization: Bearer ${key}.<secret>

{ "chat": "6772…",
  "text": "Yes! Ready now." }`}</HbCodeCard>
    <HbCodeCard title="3 · Ask to be paid, hand over">{`POST /api/business/v1/payments
{ "chat": "6772…", "amount": 360,
  "note": "2 veg thalis" }

POST /api/business/v1/chats/6772…/handover
{ "reason": "refund" }`}</HbCodeCard>
    <HbCodeCard title="4 · Check it came from Helloo">{`v1 = HMAC_SHA256(signing secret,
                 t + "." + raw body)`}</HbCodeCard>
    <HellooCard style={{ padding: 14 }}><div style={{ fontSize: 13.5, fontWeight: 800, color: T.ink }}>5 · Connect an AI agent</div><div style={{ fontSize: 12, color: T.inkSoft, margin: "4px 0 10px", lineHeight: 1.45 }}>Any AI that speaks MCP can work your inbox at <span style={{ fontFamily: HB_MONO }}>/api/business/mcp</span> with your key, using these tools:</div><div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>{["list_chats", "read_chat", "send_message", "request_payment", "hand_over", "read_menu"].map(tool)}</div></HellooCard>
    <HbNoteText>The rules the API keeps: no customer's number, ever · replies only in chats a customer started · the assistant is always labelled · nothing can be written while a person has the chat.</HbNoteText>
  </HbPage>;
}

// The whole flow, from Me → Business chat (the owner, on a shop's side), or
// Me → Shop inbox (a team member, `teamShop` = { id, name }).
function HellooBusinessChat({ shop, teamShop = null, onClose, onToast }) {
  const [page, setPage] = useStateHB(teamShop ? "inbox" : "home");
  const [b, setB] = useStateHB(null);
  // The shop's name as customers see it in Helloo (its handle), the same
  // on every one of these screens.
  const shopName = (b && b.shop && b.shop.name) || (teamShop ? teamShop.name : shop && (shop.handle || shop.name)) || "Your shop";
  const [problem, setProblem] = useStateHB("");
  const [row, setRow] = useStateHB(null);
  const reload = () => { setProblem(""); return hellooBizApi.get(teamShop ? teamShop.id : "").then((r) => setB(r.business)).catch((e) => setProblem(hbErr(e))); };
  useEffectHB(() => { reload(); }, []);
  const save = (changes) => hellooBizApi.save(changes).then((r) => setB(r.business));
  const home = teamShop ? null : "home";
  const back = () => { if (page === "thread") { setPage("inbox"); reload(); } else if (page === home || (teamShop && page === "inbox")) onClose(); else setPage(home || "inbox"); };
  useHellooBackLayer(true, back);
  if (!b) return <HbPage testid="biz-loading" title={teamShop ? "Shop inbox" : "Business chat"} subtitle={shopName} onBack={onClose}>{problem ? <><HbProblem text={`${teamShop ? "The shop inbox" : "Business chat"} didn't load: ${problem}`} /><HellooSecondary Icon={HlRetry} onClick={reload}>Try again</HellooSecondary></> : <HbLoading />}</HbPage>;
  if (page === "thread" && row) return <HbThread row={row} shopName={shopName} teamShop={teamShop ? teamShop.id : ""} onBack={back} onToast={onToast} />;
  if (page === "inbox") return <HbInboxPage shopName={shopName} teamShop={teamShop ? teamShop.id : ""} mode={b.mode} onBack={back} onOpen={(c) => { setRow(c); setPage("thread"); }} />;
  if (page === "answer") return <HbAnswer b={b} onSave={save} onBack={back} go={setPage} />;
  if (page === "connect") return <HbConnect b={b} onSave={save} onReload={reload} onBack={back} go={setPage} onToast={onToast} />;
  if (page === "team") return <HbTeam b={b} onChange={setB} onBack={back} onToast={onToast} />;
  if (page === "docs") return <HbDocs b={b} onBack={back} />;
  return <HbHome b={b} go={setPage} onClose={onClose} />;
}
