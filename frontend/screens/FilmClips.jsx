// src/screens/FilmClips.jsx
//
// Clips of paid films (GLOOBAL's server/lib/filmClips.js). A maker of a paid
// video decides whether other people may post clips of it. When they may,
// every clip carries a "Watch the full film" link, and a share of each sale
// through a clip goes to its poster — paid automatically, which the maker
// agrees to with their PIN. Off until the maker turns it on; copies of a
// paid film are never allowed.
import { useState as useStateH58, useEffect as useEffectH58 } from "react";
import { Scissors as HlClipCut, Film as HlClipFilm } from "lucide-react";

var hellooClipsApi = {
  of: (id) => gloobalApiClient.get(`/api/social/posts/${encodeURIComponent(id)}/clips`),
  set: (id, body) => gloobalApiClient.put(`/api/social/posts/${encodeURIComponent(id)}/clips`, body),
};

// On a clip: the film it comes from, and its price.
function HellooFullFilmButton({ post, onOpen, testid = "social-viewer-fullfilm" }) {
  const c = post && post.clipOf;
  if (!c) return null;
  const neat = (n, cur) => hellooMoneyText(n, cur).replace(/\.00(?=\D|$)/g, "");
  const price = c.pay && c.pay.mode === "once" ? neat(c.pay.price, c.pay.currency) : c.pay ? `${neat(c.pay.perMinute, c.pay.currency)}/min` : "";
  return <button type="button" data-testid={testid} onClick={() => onOpen(post)} aria-label={`Watch the full film: ${c.title}`} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 9, maxWidth: "100%", padding: "8px 12px 8px 9px", marginBottom: 10, borderRadius: 12, border: "none", background: "rgba(255,255,255,0.24)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", color: "#fff", cursor: "pointer", fontFamily: T.fontBody, textAlign: "left", textShadow: "0 1px 3px rgba(0,0,0,0.4)" }}>
    <HlClipFilm size={18} color="#fff" style={{ flexShrink: 0 }} />
    <span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 13, fontWeight: 800 }}>Watch the full film</span><span style={{ display: "block", fontSize: 12, fontWeight: 600, opacity: 0.92, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.title}{price ? ` · ${price}` : ""}</span></span>
  </button>;
}

function HellooClipNumber({ label, value, onChange, min, max, unit, testid }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "10px 14px", borderTop: `1px solid ${T.line}` }}>
    <span style={{ flex: 1, fontSize: 14, color: T.ink, fontWeight: 600 }}>{label}</span>
    <button type="button" aria-label={`Less: ${label}`} onClick={() => onChange(Math.max(min, value - (max > 50 ? 5 : 1)))} style={{ width: 32, height: 32, borderRadius: 10, border: `1.5px solid ${T.line}`, background: "none", color: T.ink, fontSize: 18, fontWeight: 800, cursor: "pointer" }}>−</button>
    <span data-testid={testid} style={{ minWidth: 56, textAlign: "center", fontSize: 14.5, fontWeight: 800, color: T.ink }}>{value}{unit}</span>
    <button type="button" aria-label={`More: ${label}`} onClick={() => onChange(Math.min(max, value + (max > 50 ? 5 : 1)))} style={{ width: 32, height: 32, borderRadius: 10, border: `1.5px solid ${T.line}`, background: "none", color: T.ink, fontSize: 18, fontWeight: 800, cursor: "pointer" }}>+</button>
  </div>;
}

// The maker's rules for clips of their paid film.
function HellooFilmClipsSheet({ post, onClose, onToast }) {
  useHellooBackLayer(true, onClose);
  const [view, setView] = useStateH58(null);
  const [r, setR] = useStateH58(null);
  const [pin, setPin] = useStateH58("");
  const [busy, setBusy] = useStateH58(false);
  const [err, setErr] = useStateH58("");
  useEffectH58(() => { hellooClipsApi.of(post.id).then((v) => { setView(v); setR(Object.assign({}, v.rules)); }).catch((e) => setErr((e && e.message) || "Couldn't open this.")); }, [post.id]);
  const set = (k) => (v) => setR((x) => Object.assign({}, x, { [k]: v }));
  const needsPin = r && r.allowed && r.share > 0 && !(view && view.rules.agreed && view.rules.share === r.share);
  const save = () => {
    setBusy(true); setErr("");
    hellooClipsApi.set(post.id, { allowed: r.allowed, maxSeconds: r.maxSeconds, blockLastMinutes: r.blockLastMinutes, maxCoverage: r.maxCoverage, perPage: r.perPage, share: r.share, pin }).then((out) => {
      setBusy(false); setPin("");
      onToast(out.rules.allowed ? "Clips are on · each one links to your film" : "Clips are off · copies stay blocked");
      onClose();
    }).catch((e) => { setBusy(false); setPin(""); setErr((e && e.message) || "Couldn't save that."); });
  };
  return <div data-testid="film-clips" style={{ position: "absolute", inset: 0, zIndex: 76, background: HT.screenBg || T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody }}>
    <style>{"[data-testid=helloo-bottom-bar]{display:none !important}"}</style>
    <HellooTop left={<NavBackButton onClick={onClose} />} title="Clips by others" subtitle={String(post.caption || "").split("\n")[0].slice(0, 40) || "Your film"} />
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "4px 16px 20px" }}>
      {!r ? <div style={{ padding: 10, color: T.inkSoft, fontSize: 13 }}>{err || "Opening…"}</div> : <>
        <HellooCard style={{ marginBottom: 12 }}><div style={{ display: "flex", alignItems: "center", gap: 12, padding: "13px 14px" }}>
          <HlClipCut size={20} color={T.accent} />
          <span style={{ flex: 1, fontSize: 14, color: T.ink, lineHeight: 1.45 }}><b>Let people post clips</b><br /><span style={{ fontSize: 12.5, color: T.inkSoft }}>Each clip gets a "Watch the full film" link. Full copies are always blocked.</span></span>
          <HellooAppSwitch on={r.allowed} onFlip={() => set("allowed")(!r.allowed)} label="Let people post clips" testid="film-clips-allowed" />
        </div></HellooCard>
        {r.allowed ? <HellooCard style={{ marginBottom: 12 }}>
          <div style={{ padding: "11px 14px 4px", fontSize: 12.5, fontWeight: 800, color: T.inkSoft }}>Your rules</div>
          <HellooClipNumber label="Longest clip" value={r.maxSeconds} onChange={set("maxSeconds")} min={5} max={120} unit=" s" testid="film-clips-seconds" />
          <HellooClipNumber label="Keep the ending (no clips from the last…)" value={r.blockLastMinutes} onChange={set("blockLastMinutes")} min={0} max={60} unit=" min" testid="film-clips-ending" />
          <HellooClipNumber label="Most of the film in clips" value={r.maxCoverage} onChange={set("maxCoverage")} min={5} max={50} unit="%" testid="film-clips-coverage" />
          <HellooClipNumber label="Clips per page" value={r.perPage} onChange={set("perPage")} min={1} max={20} unit="" testid="film-clips-perpage" />
          <HellooClipNumber label="Share to the clip's poster" value={r.share} onChange={set("share")} min={0} max={30} unit="%" testid="film-clips-share" />
        </HellooCard> : null}
        {r.allowed && r.share > 0 ? <div style={{ padding: "11px 14px", borderRadius: 14, background: HT.freeSoft, color: HT.free, fontSize: 12.5, fontWeight: 700, lineHeight: 1.45, marginBottom: 12 }}>When someone buys the film through a clip, {r.share}% of what they pay goes from you to the person who posted the clip, automatically. GLOOBAL keeps nothing.</div> : null}
        {view && view.clips ? <div data-testid="film-clips-stats" style={{ fontSize: 13, color: T.inkSoft, margin: "0 4px 12px" }}>{view.clips} {view.clips === 1 ? "clip" : "clips"} by {view.posters} {view.posters === 1 ? "person" : "people"} · {view.covered}% of the film · {view.salesThroughClips} {view.salesThroughClips === 1 ? "sale" : "sales"} through clips · {hellooMoneyText(view.sharedOut, view.currency)} shared</div> : null}
        {needsPin ? <GloobalPinField testid="film-clips-pin" value={pin} onChange={(v) => { setPin(v); setErr(""); }} title="Agree to the clip share" note="Enter your GLOOBAL PIN" /> : null}
        {err ? <div role="alert" style={{ fontSize: 13, fontWeight: 700, color: T.negative, margin: "8px 2px" }}>{err}</div> : null}
      </>}
    </div>
    <div style={{ padding: "10px 16px calc(16px + env(safe-area-inset-bottom, 0px))" }}><span data-testid="film-clips-save" style={{ display: "flex" }}><HellooPrimary disabled={!r || busy || (needsPin && pin.length < 4)} onClick={save}>{busy ? "Saving…" : needsPin ? "Agree with PIN" : "Save"}</HellooPrimary></span></div>
  </div>;
}
