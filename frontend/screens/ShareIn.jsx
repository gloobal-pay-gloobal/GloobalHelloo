// ─────────────────────────────────────────────────────────────────
// Helloo · Share in.
//
// Something shared INTO Helloo from another app — a GLOOBAL QR from the
// GLOOBAL app, a photo, a link. Two ways it arrives:
//   - the phone's own share sheet (Android, Helloo installed): the
//     manifest's share_target posts to /share-in, src/sw.js keeps the
//     text and the picture in a cache and opens "/?share=in";
//   - GLOOBAL's own "Helloo" button: "/?sharetext=…&shareqr=…", the words
//     and which code to draw beside them (hellooShareQrFile).
// Then: "Send to…", your chats; tap one and it is sent there. Private
// chats are never listed — they make no sign until opened by name.
// ─────────────────────────────────────────────────────────────────
import { useState as useStateH48, useEffect as useEffectH48 } from "react";

var HELLOO_SHARE_CACHE = "helloo-share-in";

// GLOOBAL's "Helloo" button cannot hand a picture across in a link, so it
// says WHICH code goes with the words — shareqr (the pay link), qrstyle
// (the animal) and qrcolor — and the same picture is drawn here, with the
// same drawing code GLOOBAL uses. Only a GLOOBAL pay link is ever drawn:
// a link somebody crafted cannot make Helloo dress another address up as
// a GLOOBAL code. No picture is not a failure; the words still go.
function hellooShareQrValue(params) {
  const value = String((params && params.get("shareqr")) || "").slice(0, 300);
  const origin = typeof GLOOBAL_PAY_ORIGIN === "string" ? GLOOBAL_PAY_ORIGIN : "";
  return value && origin && value.indexOf(`${origin}/`) === 0 && !/\s/.test(value) ? value : "";
}
async function hellooShareQrFile(params) {
  try {
    const value = hellooShareQrValue(params);
    if (!value || typeof gloobalQrToPngBlob !== "function" || typeof File === "undefined") return null;
    const style = String(params.get("qrstyle") || "").slice(0, 24);
    const color = String(params.get("qrcolor") || "").slice(0, 24);
    const blob = await gloobalQrToPngBlob(value, { animal: /^[a-z0-9_-]+$/i.test(style) ? style : null, discColor: /^#[0-9a-f]{3,8}$/i.test(color) ? color : undefined });
    return blob ? new File([blob], "gloobal-qr.png", { type: "image/png" }) : null;
  } catch (e) {
    return null;
  }
}

// What came in, read once and then thrown away. { text, file } or null.
async function hellooReadShareIn() {
  try {
    const url = new URL(window.location.href);
    const typed = url.searchParams.get("sharetext");
    if (typed) return { text: typed.slice(0, 2000), file: await hellooShareQrFile(url.searchParams) };
    if (url.searchParams.get("share") !== "in" || typeof caches === "undefined") return null;
    const cache = await caches.open(HELLOO_SHARE_CACHE);
    const meta = await cache.match("/share-in/meta");
    if (!meta) return null;
    const m = await meta.json();
    const list = Array.isArray(m.files) ? m.files : (m.fileName ? [{ name: m.fileName, type: m.fileType }] : []);
    const files = [];
    for (let i = 0; i < list.length; i += 1) {
      const hit = (await cache.match(`/share-in/file/${i}`)) || (i === 0 ? await cache.match("/share-in/file") : null);
      if (!hit) continue;
      const blob = await hit.blob();
      if (blob.size) files.push(new File([blob], list[i].name || `shared-${i}`, { type: blob.type || list[i].type || "" }));
    }
    await caches.delete(HELLOO_SHARE_CACHE);
    const text = [m.text, m.url].filter(Boolean).filter((v, i, all) => !(i === 1 && all[0].includes(v))).join(" ").trim() || String(m.title || "").trim();
    // A WhatsApp export goes to Import instead of "Send to…".
    const wa = await hellooWaFromFiles(files);
    if (wa) return { wa };
    const file = files.find((f) => /^image\//.test(f.type)) || null;
    return text || file ? { text: text.slice(0, 2000), file } : null;
  } catch (e) {
    return null;
  }
}

function HellooShareInSheet({ share, chats, onSend, onClose }) {
  const [q, setQ] = useStateH48("");
  const [busy, setBusy] = useStateH48("");
  const [pic, setPic] = useStateH48("");
  useEffectH48(() => {
    if (!share || !share.file) return undefined;
    const u = URL.createObjectURL(share.file);
    setPic(u);
    return () => URL.revokeObjectURL(u);
  }, [share]);
  const list = (chats || []).filter((c) => !c.private && c.person);
  const t = q.trim().toLowerCase();
  const shown = (t ? list.filter((c) => String(c.person.handle || c.person.name || "").toLowerCase().includes(t)) : list).slice(0, 40);
  const send = async (c) => {
    if (busy) return;
    setBusy(c.id);
    try { await onSend(c); } finally { setBusy(""); }
  };
  return <HellooSheet label="Send to" onClose={onClose} zIndex={280}><div data-testid="helloo-share-in">
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
      <div style={{ fontSize: 16, fontWeight: 800, fontFamily: T.fontDisplay, color: T.ink }}>Send to</div>
      <button onClick={onClose} aria-label="Close" className="v2-tap" style={{ width: 32, height: 32, borderRadius: "50%", border: "none", background: T.surfaceSunk, color: T.inkSoft, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><HlX size={16} /></button>
    </div>
    <HellooCard style={{ display: "flex", alignItems: "center", gap: 11, padding: 10, marginBottom: 10 }}>
      {pic ? <img src={pic} alt="" style={{ width: 54, height: 54, borderRadius: HELLOO_THUMB_RADIUS, objectFit: "cover", flexShrink: 0, background: T.surfaceSunk }} /> : null}
      <div data-testid="helloo-share-in-text" style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: T.inkSoft, lineHeight: 1.4, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", wordBreak: "break-word" }}>{share.text || "Photo"}</div>
    </HellooCard>
    <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "0 12px", height: 40, borderRadius: 14, background: T.surfaceSunk, marginBottom: 10 }}>
      <HlSearch size={15} color={T.inkFaint} />
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search chats" aria-label="Search chats" style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "none", fontSize: 14, color: T.ink, fontFamily: T.fontBody }} />
    </div>
    <div style={{ maxHeight: "48vh", overflowY: "auto" }}>{shown.length ? <HellooCard>{shown.map((c, i) => <button key={c.id} data-testid="helloo-share-in-chat" onClick={() => send(c)} disabled={Boolean(busy)} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", border: "none", borderTop: i ? `1px solid ${T.line}` : "none", background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}>
      <HellooAvatar person={c.person} size={42} />
      <span style={{ display: "inline-flex", alignItems: "center", gap: 4, flex: 1, minWidth: 0, maxWidth: "100%" }}><span style={{ minWidth: 0, fontSize: 14.5, fontWeight: 800, color: T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.person.handle || c.person.name}</span>{c.person && !c.person.group ? <HellooBadge tier={c.person.badge || 1} size={12.5} /> : null}</span>
      <span style={{ display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 800, color: T.accent, background: T.accentSoft, borderRadius: 999, padding: "6px 11px", flexShrink: 0 }}>{busy === c.id ? "Sending…" : <><HlSend size={13} />Send</>}</span>
    </button>)}</HellooCard> : <HellooCard style={{ padding: "16px", fontSize: 13, color: T.inkSoft, textAlign: "center" }}>{t ? "No chat by that name" : "No chats yet. Start one, then share again."}</HellooCard>}</div>
  </div></HellooSheet>;
}
