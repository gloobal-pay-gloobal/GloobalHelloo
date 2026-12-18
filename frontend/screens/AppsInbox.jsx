// src/screens/AppsInbox.jsx
//
// Apps on Helloo (GLOOBAL Tools, step 2; server/lib/toolMessages.js in
// GLOOBAL). Apps a person signed in to with GLOOBAL can message them here,
// and only because they said yes:
//   - messages they need (receipts, alerts, replies), and
//   - offers, which pay them to read (₹0.50 in India, read for 5 seconds,
//     paid by the ordinary Ads & Earn route — the app pays, not GLOOBAL).
// Every app has its two switches at the top of its page, one tap stops it,
// and a report stops it for good (and, after enough people, for everyone).
// The app never gets their number: it writes to their ID in the app.
import { useState as useStateH56, useEffect as useEffectH56, useRef as useRefH56 } from "react";
import { AppWindow as HlAppWin, BadgePercent as HlOffer, Flag as HlAppFlag, ExternalLink as HlLinkOut, Check as HlCheckA } from "lucide-react";

var hellooAppsApi = {
  inbox: () => gloobalApiClient.get("/api/tools/inbox"),
  thread: (clientId) => gloobalApiClient.get(`/api/tools/inbox/${encodeURIComponent(clientId)}`),
  settings: (clientId, body) => gloobalApiClient.post(`/api/tools/inbox/${encodeURIComponent(clientId)}/settings`, body),
  report: (id) => gloobalApiClient.post(`/api/tools/messages/${encodeURIComponent(id)}/report`, {}),
  // An offer is an Ads & Earn view: start the clock, then claim.
  offerStart: (id) => gloobalApiClient.post(`/api/ads/${encodeURIComponent(id)}/start`, {}),
  offerClaim: (id) => gloobalApiClient.post(`/api/ads/${encodeURIComponent(id)}/claim`, {}),
};
var hellooAppsErr = (e, fallback) => (e && e.body && e.body.message) || (e && e.message) || fallback;

function HellooAppFace({ name, size = 44 }) {
  const letter = String(name || "?").trim().charAt(0).toUpperCase() || "?";
  return <span aria-hidden="true" style={{ width: size, height: size, borderRadius: size * 0.3, background: T.surfaceSunk || T.accentSoft, border: `1px solid ${T.line}`, color: T.ink, display: "inline-flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: size * 0.42, flexShrink: 0 }}>{letter}</span>;
}
function HellooAppSwitch({ on, onFlip, label, testid, busy }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} data-testid={testid} disabled={busy} onClick={onFlip} style={{ flexShrink: 0, width: 44, height: 26, borderRadius: 13, border: "none", padding: 3, cursor: "pointer", background: on ? T.accent : T.line, display: "flex", justifyContent: on ? "flex-end" : "flex-start", opacity: busy ? 0.6 : 1 }}><span style={{ width: 20, height: 20, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.25)" }} /></button>;
}

// On the chats list: one row for every app that wrote, only once one has.
function HellooAppsRow({ inbox, onOpen }) {
  if (!inbox || !inbox.apps || !inbox.apps.length) return null;
  const n = inbox.apps.length;
  const names = inbox.apps.slice(0, 2).map((a) => a.name).join(", ") + (n > 2 ? ` and ${n - 2} more` : "");
  return <button type="button" onClick={onOpen} data-testid="helloo-apps-row" className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "11px 14px", marginBottom: 9, border: "none", borderRadius: HT.radius != null ? Math.min(HT.radius, 18) : 18, background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}>
    <span style={{ width: 44, height: 44, borderRadius: 14, background: T.accentSoft, color: T.accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><HlAppWin size={20} /></span>
    <span style={{ flex: 1, minWidth: 0 }}>
      <span style={{ display: "block", fontSize: 15, fontWeight: 800, color: T.ink }}>Apps</span>
      <span style={{ display: "block", fontSize: 12.5, color: T.inkSoft, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{names} · only the ones you allowed</span>
    </span>
    {inbox.unread > 0 ? <span data-testid="helloo-apps-unread" style={{ minWidth: 20, height: 20, borderRadius: 10, background: T.accent, color: "#fff", fontSize: 11, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 6px" }}>{inbox.unread}</span> : null}
  </button>;
}

function HellooAppsScreen({ inbox, onOpenApp, onBack }) {
  const apps = (inbox && inbox.apps) || [];
  return <HellooScreen><HellooTop left={<NavBackButton onClick={onBack} />} title="Apps" /><div data-testid="helloo-apps" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 16px 30px" }}>
    <div style={{ fontSize: 12.5, color: T.inkSoft, lineHeight: 1.5, margin: "2px 4px 12px" }}>Apps you signed in to with GLOOBAL. They can write here only because you allowed it, and never get your number.</div>
    {apps.length ? <HellooCard>{apps.map((a, i) => <button key={a.clientId} type="button" data-testid="helloo-app" onClick={() => onOpenApp(a.clientId)} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "11px 14px", border: "none", borderTop: i ? `1px solid ${T.line}` : "none", background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}>
      <HellooAppFace name={a.name} />
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}><span style={{ flex: 1, minWidth: 0, fontSize: 15, fontWeight: 800, color: T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.name}</span><span style={{ fontSize: 11, fontWeight: 700, color: a.unread ? T.accent : T.inkFaint, flexShrink: 0 }}>{a.last ? hellooWhen(a.last.at) : ""}</span></span>
        <span style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 3 }}>{a.last && a.last.kind === "offer" ? <span style={{ padding: "1px 7px", borderRadius: 999, background: HT.freeSoft, color: HT.free, fontSize: 11, fontWeight: 800 }}>Offer</span> : null}<span style={{ flex: 1, minWidth: 0, fontSize: 13, color: a.unread ? T.ink : T.inkSoft, fontWeight: a.unread ? 700 : 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{a.last ? a.last.title : ""}</span>{a.unread > 0 ? <span style={{ minWidth: 20, height: 20, borderRadius: 10, background: T.accent, color: "#fff", fontSize: 11, fontWeight: 800, display: "inline-flex", alignItems: "center", justifyContent: "center", padding: "0 6px" }}>{a.unread}</span> : null}</span>
      </span>
    </button>)}</HellooCard> : <HellooCard style={{ padding: "16px", fontSize: 13, color: T.inkSoft, textAlign: "center" }}>No app has written to you.</HellooCard>}
  </div></HellooScreen>;
}

// One offer: read it for its seconds, then it pays.
function HellooAppOffer({ m, onPaid, onToast }) {
  const o = m.offer || {};
  const [state, setState] = useStateH56(o.paid ? "paid" : "idle"); // idle · reading · claiming · paid · gone
  const [left, setLeft] = useStateH56(o.seconds || 5);
  const [amount, setAmount] = useStateH56(o.amount || 0);
  const timer = useRefH56(null);
  useEffectH56(() => () => clearInterval(timer.current), []);
  const money = (v) => (typeof hellooMoneyText === "function" ? hellooMoneyText(v, o.currency) : `${v} ${o.currency}`);
  const claim = async () => {
    setState("claiming");
    try {
      const r = await hellooAppsApi.offerClaim(o.id);
      if (r && r.paid) { setAmount(r.amount); setState("paid"); if (onPaid) onPaid(r.amount, r.currency); return; }
      setState("gone");
    } catch (e) {
      if (e && e.body && e.body.code === "too_soon") { setLeft(e.body.left || 1); setState("reading"); timer.current = setInterval(tick, 1000); return; }
      setState("gone"); if (onToast) onToast(hellooAppsErr(e, "That offer didn't pay. Try again later."));
    }
  };
  function tick() { setLeft((s) => { if (s <= 1) { clearInterval(timer.current); claim(); return 0; } return s - 1; }); }
  const read = async () => {
    try {
      await hellooAppsApi.offerStart(o.id);
      setLeft(o.seconds || 5); setState("reading");
      clearInterval(timer.current); timer.current = setInterval(tick, 1000);
    } catch (e) { setState("gone"); if (onToast) onToast(hellooAppsErr(e, "That offer has ended.")); }
  };
  const showText = state !== "idle" || !o.open;
  return <div data-testid="helloo-app-offer" data-state={state}>
    <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 6 }}><span style={{ display: "inline-flex", alignItems: "center", gap: 4, padding: "2px 8px", borderRadius: 999, background: HT.freeSoft, color: HT.free, fontSize: 11, fontWeight: 800 }}><HlOffer size={12} />Offer · paid to read</span></div>
    <div style={{ fontSize: 15, fontWeight: 800, color: T.ink, overflowWrap: "anywhere" }}>{m.title}</div>
    {showText && m.body ? <div style={{ fontSize: 13.5, color: T.ink, lineHeight: 1.5, marginTop: 4, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.body}</div> : null}
    {showText && m.link ? <a href={m.link} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 6, fontSize: 13, fontWeight: 700, color: T.accent, textDecoration: "none" }}>Open <HlLinkOut size={13} /></a> : null}
    <div style={{ marginTop: 10 }}>
      {state === "idle" && o.open ? <button type="button" data-testid="helloo-app-offer-read" onClick={read} className="v2-tap" style={{ height: 40, padding: "0 16px", borderRadius: 12, border: "none", background: HT.free, color: "#fff", fontWeight: 800, fontSize: 13.5, cursor: "pointer", fontFamily: T.fontBody }}>Read it · get {money(o.price)}</button> : null}
      {state === "reading" ? <div data-testid="helloo-app-offer-left" style={{ fontSize: 13, fontWeight: 800, color: HT.free }}>Reading… {left}s, then {money(o.price)} is yours</div> : null}
      {state === "claiming" ? <div style={{ fontSize: 13, fontWeight: 700, color: T.inkSoft }}>Paying…</div> : null}
      {state === "paid" ? <div data-testid="helloo-app-offer-paid" style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 13, fontWeight: 800, color: HT.free }}><HlCheckA size={15} />{money(amount)} paid to you for reading</div> : null}
      {(state === "gone" || (state === "idle" && !o.open)) ? <div style={{ fontSize: 12.5, color: T.inkFaint }}>This offer has ended.</div> : null}
    </div>
  </div>;
}

function HellooAppThreadScreen({ clientId, onBack, onToast, onChanged }) {
  const [data, setData] = useStateH56(null);
  const [busy, setBusy] = useStateH56("");
  const [sure, setSure] = useStateH56("");
  const load = () => hellooAppsApi.thread(clientId).then((r) => { setData(r); if (onChanged) onChanged(); }).catch((e) => setData({ error: hellooAppsErr(e, "Couldn't open this app's messages.") }));
  useEffectH56(() => { load(); }, [clientId]);
  const end = useRefH56(null);
  useEffectH56(() => { try { if (end.current) end.current.scrollIntoView({ block: "end" }); } catch (e) { /* ok */ } }, [data && data.messages && data.messages.length]);
  const flip = async (k) => {
    if (!data || !data.settings) return;
    setBusy(k);
    try { const r = await hellooAppsApi.settings(clientId, { [k]: !data.settings[k] }); setData((d) => Object.assign({}, d, { settings: r.settings })); } catch (e) { if (onToast) onToast(hellooAppsErr(e, "Couldn't change that.")); }
    setBusy("");
  };
  const stopAll = async () => {
    setBusy("stop");
    try { const r = await hellooAppsApi.settings(clientId, { needed: false, offers: false }); setData((d) => Object.assign({}, d, { settings: r.settings })); if (onToast) onToast(`${data.app.name} can't message you now`); } catch (e) { if (onToast) onToast(hellooAppsErr(e, "Couldn't stop it.")); }
    setBusy("");
  };
  const report = async (m) => {
    if (sure !== m.id) { setSure(m.id); return; }
    setSure("");
    try { const r = await hellooAppsApi.report(m.id); setData((d) => Object.assign({}, d, { settings: r.settings, messages: d.messages.map((x) => (x.id === m.id ? Object.assign({}, x, { reported: true }) : x)) })); if (onToast) onToast("Reported. This app can't message you any more."); } catch (e) { if (onToast) onToast(hellooAppsErr(e, "Couldn't report it.")); }
  };
  const app = data && data.app;
  const s = (data && data.settings) || { needed: false, offers: false };
  return <HellooScreen><HellooTop left={<NavBackButton onClick={onBack} />} title={app ? app.name : "App"} subtitle={app ? [app.home, app.by ? `by ${app.by}` : ""].filter(Boolean).join(" · ") : ""} />
    <div data-testid="helloo-app-thread" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 16px 30px" }}>
      {!data ? <div style={{ padding: 30, textAlign: "center", color: T.inkSoft, fontSize: 13 }}>Opening…</div> : data.error ? <div style={{ padding: 30, textAlign: "center", color: T.inkSoft, fontSize: 13 }}>{data.error}</div> : <>
        {data.connected ? <HellooCard style={{ padding: "4px 14px", marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0" }}><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 13.5, fontWeight: 800, color: T.ink }}>Messages you need</span><span style={{ display: "block", fontSize: 11.5, color: T.inkFaint }}>Receipts, alerts and replies</span></span><HellooAppSwitch on={s.needed} busy={busy === "needed"} label="Messages you need" testid="helloo-app-needed" onFlip={() => flip("needed")} /></div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderTop: `1px solid ${T.line}` }}><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 13.5, fontWeight: 800, color: T.ink }}>Offers, paid to read</span><span style={{ display: "block", fontSize: 11.5, color: T.inkFaint }}>It pays you for each one you read</span></span><HellooAppSwitch on={s.offers} busy={busy === "offers"} label="Offers, paid to read" testid="helloo-app-offers" onFlip={() => flip("offers")} /></div>
          {s.needed || s.offers ? <div style={{ padding: "6px 0 10px", borderTop: `1px solid ${T.line}` }}><button type="button" data-testid="helloo-app-stop" onClick={stopAll} disabled={busy === "stop"} style={{ border: "none", background: "none", padding: 0, color: T.danger || T.ink, fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: T.fontBody }}>Stop all messages from {app.name}</button></div> : null}
        </HellooCard> : <HellooCard style={{ padding: "12px 14px", marginBottom: 12, fontSize: 12.5, color: T.inkSoft }}>You removed this app in GLOOBAL. It can't message you.</HellooCard>}
        {(data.messages || []).map((m) => <HellooCard key={m.id} style={{ padding: "12px 14px", marginBottom: 10 }}>
          <div data-testid="helloo-app-message" data-kind={m.kind}>
            {m.kind === "offer" ? <HellooAppOffer m={m} onToast={onToast} onPaid={(amt, cur) => onToast && onToast(`${hellooMoneyText(amt, cur)} added for reading`)} /> : <>
              <div style={{ fontSize: 15, fontWeight: 800, color: T.ink, overflowWrap: "anywhere" }}>{m.title}</div>
              {m.body ? <div style={{ fontSize: 13.5, color: T.ink, lineHeight: 1.5, marginTop: 4, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{m.body}</div> : null}
              {m.link ? <a href={m.link} target="_blank" rel="noopener noreferrer" style={{ display: "inline-flex", alignItems: "center", gap: 5, marginTop: 6, fontSize: 13, fontWeight: 700, color: T.accent, textDecoration: "none" }}>Open <HlLinkOut size={13} /></a> : null}
            </>}
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
              <span style={{ flex: 1, fontSize: 11, color: T.inkFaint }}>{hellooWhen(m.at)}</span>
              {m.reported ? <span style={{ fontSize: 11.5, fontWeight: 700, color: T.inkFaint }}>Reported</span> : <button type="button" data-testid="helloo-app-report" onClick={() => report(m)} style={{ display: "inline-flex", alignItems: "center", gap: 4, border: "none", background: "none", padding: 0, color: sure === m.id ? (T.danger || T.ink) : T.inkFaint, fontWeight: 700, fontSize: 11.5, cursor: "pointer", fontFamily: T.fontBody }}><HlAppFlag size={12} />{sure === m.id ? "Tap again: report and stop this app" : "Report"}</button>}
            </div>
          </div>
        </HellooCard>)}
        <div ref={end} />
      </>}
    </div>
  </HellooScreen>;
}
