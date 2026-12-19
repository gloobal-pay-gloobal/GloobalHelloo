// frontend/screens/Social.jsx
//
// GLOOBAL Social inside Helloo: For you, Explore, profiles, posting, and
// comments. Every face here is a GLOOBAL account, so every like and every
// comment is from a real person (or a shop speaking as itself). A post can
// carry things from the poster's own shop, each with its own CEL | currency
// button that opens that shop's menu in a chat — the same order flow as
// everywhere else in Helloo.
import { useState as useStateH40, useEffect as useEffectH40, useRef as useRefH40, useCallback as useCallbackH40 } from "react";
import { Rocket as SxBoost, BarChart2 as SxViews, Users as SxVisitors, Heart as SxHeart, MessageCircle as SxComment, Coins as SxCoins, Grid3x3 as SxGrid, Clapperboard as SxReels, PlaySquare as SxVideo, CircleDashed as SxStory, Images as SxPost, MoreHorizontal as SxMore, Volume2 as SxSound, VolumeX as SxMute, ImagePlus as SxAddPic, Tag as SxTag, TrendingUp as SxTrend, SlidersHorizontal as SxFilter, Hash as SxHash, Copy as SxCopy, Clock as SxClock, Eye as SxEye, EyeOff as SxEyeOff, Repeat2 as SxRepost, Bookmark as SxSave, AtSign as SxAt, History as SxMine, Menu as SxLines, Library as SxSaved, FolderPlus as SxNewFolder, Globe2 as SxGlobe, Lock as SxLock, Play as SxPlay, Pause as SxPause, RotateCcw as SxReplay, ChevronsDown as SxAutoNext } from "lucide-react";

// Who you are on Social — yourself or a shop you run — is chosen here, apart
// from who you are in chats. It starts as yourself and is kept on the phone.
var SOCIAL_AS_KEY = "helloo.social.as";
var socialFaceNow = { account: "", as: "self" };
function socialFaceLoad(accountId) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(SOCIAL_AS_KEY) || "null"); } catch (e) { /* private window */ }
  socialFaceNow = saved && accountId && saved.account === accountId && typeof saved.as === "string" && saved.as ? { account: accountId, as: saved.as } : { account: accountId || "", as: "self" };
  return socialFaceNow.as;
}
function socialFaceSave(accountId, as) {
  socialFaceNow = { account: accountId || "", as: as || "self" };
  try { localStorage.setItem(SOCIAL_AS_KEY, JSON.stringify(socialFaceNow)); } catch (e) { /* private window */ }
}
// Where the phone is, only if location is already allowed (never asks):
// for boosted posts meant for a place. Kept a few minutes, on the phone.
var socialPlaceNow = { at: 0, where: null };
function socialQuietPlace() {
  if (Date.now() - socialPlaceNow.at < 5 * 60e3) return Promise.resolve(socialPlaceNow.where);
  return new Promise((resolve) => {
    try {
      if (typeof navigator === "undefined" || !navigator.geolocation || !navigator.permissions || !navigator.permissions.query) return resolve(null);
      navigator.permissions.query({ name: "geolocation" }).then((st) => {
        if (!st || st.state !== "granted") return resolve(null);
        navigator.geolocation.getCurrentPosition((p) => { socialPlaceNow = { at: Date.now(), where: { lat: p.coords.latitude, lng: p.coords.longitude } }; resolve(socialPlaceNow.where); }, () => resolve(null), { enableHighAccuracy: false, timeout: 6000, maximumAge: 600000 });
      }).catch(() => resolve(null));
    } catch (e) { resolve(null); }
  });
}
function socialBoostQuery(pl) {
  const q = [`kind=${pl.kind}`];
  if (pl.kind === "near" && pl.where) q.push(`km=${pl.km}`, `lat=${pl.where.lat.toFixed(3)}`, `lng=${pl.where.lng.toFixed(3)}`);
  if (pl.kind === "city") q.push(`cities=${pl.cities.map((c) => c.id).join(",")}`);
  if (pl.kind === "state") q.push(`states=${pl.states.map((c) => c.id).join(",")}`);
  return q.join("&");
}
function socialAs(path) { return `${path}${path.indexOf("?") === -1 ? "?" : "&"}as=${encodeURIComponent(socialFaceNow.as || "self")}`; }
var socialHttp = {
  get: (path, options) => gloobalApiClient.get(socialAs(path), options),
  post: (path, body, options) => gloobalApiClient.post(socialAs(path), body, options),
  put: (path, body, options) => gloobalApiClient.put(socialAs(path), body, options)
};
var socialApi = {
  feed: (q) => socialHttp.get(`/api/social/feed${q || ""}`),
  // Paying to watch a long video (server lib/socialPay.js).
  watchQuote: (id) => socialHttp.get(`/api/social/posts/${encodeURIComponent(id)}/watch`),
  watchStart: (id, body) => socialHttp.post(`/api/social/posts/${encodeURIComponent(id)}/watch`, body),
  watchBeat: (watchId, seconds) => socialHttp.post(`/api/social/watch/${encodeURIComponent(watchId)}/beat`, { seconds }),
  watchStop: (watchId, seconds) => socialHttp.post(`/api/social/watch/${encodeURIComponent(watchId)}/stop`, { seconds }),
  setPrice: (id, pay) => socialHttp.put(`/api/social/posts/${encodeURIComponent(id)}/price`, { pay }),
  explore: (topics, tag) => socialHttp.get(`/api/social/explore?plain=1&topics=${encodeURIComponent((topics || []).join(","))}${tag ? `&tag=${encodeURIComponent(tag)}` : ""}`),
  stories: () => socialHttp.get("/api/social/stories"),
  hashtags: (q) => socialHttp.get(`/api/social/hashtags?q=${encodeURIComponent(q || "")}`),
  search: (q) => socialHttp.get(`/api/social/search?q=${encodeURIComponent(q)}`),
  profile: (gloobalId, side) => socialHttp.get(`/api/social/profile/${encodeURIComponent(gloobalId)}${side ? `?side=${side}` : ""}`),
  // A face, not an account: the person, or the shop on the same account.
  // The shop side (14 Dec): a shop's question to other shops, and a cheer
  // for a shop's milestone.
  ask: (caption) => socialHttp.post("/api/social/posts", { format: "ask", caption }, { timeoutMs: GLOOBAL_API_COLD_START_TIMEOUT_MS }),
  cheer: (to, key, on) => socialHttp.post("/api/social/cheer", { to, key, on }),
  follow: (to, on, side) => socialHttp.post("/api/social/follow", { to, on, side: side === "shop" ? "shop" : "self" }),
  people: (gloobalId, which, side) => socialHttp.get(`/api/social/people/${encodeURIComponent(gloobalId)}/${which}?side=${side === "shop" ? "shop" : "self"}`),
  like: (id, on) => socialHttp.post(`/api/social/posts/${encodeURIComponent(id)}/like`, { on }),
  repost: (id, on) => socialHttp.post(`/api/social/posts/${encodeURIComponent(id)}/repost`, { on }),
  save: (id, on) => socialHttp.post(`/api/social/posts/${encodeURIComponent(id)}/save`, { on }),
  reels: (format, before) => socialHttp.get(`/api/social/reels?format=${format === "video" ? "video" : "reel"}${before ? `&before=${encodeURIComponent(before)}` : ""}`),
  myActivity: (type) => socialHttp.get(`/api/social/my-activity?type=${encodeURIComponent(type)}`),
  myVideos: () => socialHttp.get("/api/social/my-videos"),
  fullVideo: (reelId, videoId) => gloobalApiClient.put(socialAs(`/api/social/posts/${encodeURIComponent(reelId)}/full-video`), { video: videoId || null }),
  comments: (id) => socialHttp.get(`/api/social/posts/${encodeURIComponent(id)}/comments`),
  comment: (id, text, mentions) => socialHttp.post(`/api/social/posts/${encodeURIComponent(id)}/comments`, { text, mentions: mentions || [] }),
  one: (id) => socialHttp.get(`/api/social/posts/${encodeURIComponent(id)}`),
  uncomment: (id) => gloobalApiClient.delete(socialAs(`/api/social/comments/${encodeURIComponent(id)}`)),
  report: (id, reason) => socialHttp.post(`/api/social/posts/${encodeURIComponent(id)}/report`, { reason }),
  remove: (id) => gloobalApiClient.delete(socialAs(`/api/social/posts/${encodeURIComponent(id)}`)),
  upload: (data) => socialHttp.post("/api/social/media", { data }, { timeoutMs: 120e3 }),
  editProfile: (body) => socialHttp.put("/api/social/profile", body, { timeoutMs: 60e3 }),
  archive: () => socialHttp.get("/api/social/stories/archive"),
  highlights: (id, side) => socialHttp.get(`/api/social/highlights/${encodeURIComponent(id)}?side=${side === "shop" ? "shop" : "self"}`),
  highlight: (id) => socialHttp.get(`/api/social/highlights/item/${encodeURIComponent(id)}`),
  addHighlight: (title, stories) => socialHttp.post("/api/social/highlights", { title, stories }),
  addToHighlight: (id, story) => gloobalApiClient.put(socialAs(`/api/social/highlights/${encodeURIComponent(id)}`), { add: story }),
  // A status: say you watched it, and (yours) who watched, liked, replied.
  // Boosting a post (15 Dec): the fixed price, places by name, the crowd,
  // making it (with the PIN), its counts, pause and end; and a viewer's
  // watch of a boosted post, paid through Ads & Earn's route.
  boostTerms: () => socialHttp.get("/api/social/boost/terms"),
  boostPlaces: (kind, q) => socialHttp.get(`/api/social/boost/places?kind=${kind}&q=${encodeURIComponent(q)}`),
  boostAudience: (pl) => socialHttp.get(`/api/social/boost/audience?${socialBoostQuery(pl)}`),
  boost: (body) => socialHttp.post(`/api/social/boost?tz=${-new Date().getTimezoneOffset()}`, body),
  boostOf: (postId) => socialHttp.get(`/api/social/boost/post/${encodeURIComponent(postId)}`),
  boostChange: (id, action) => socialHttp.post(`/api/social/boost/${encodeURIComponent(id)}`, { action }),
  boostStart: (id, where) => gloobalApiClient.post(`/api/ads/${encodeURIComponent(id)}/start?tz=${-new Date().getTimezoneOffset()}${where ? `&lat=${where.lat.toFixed(3)}&lng=${where.lng.toFixed(3)}` : ""}`, {}),
  boostClaim: (id) => gloobalApiClient.post(`/api/ads/${encodeURIComponent(id)}/claim`, {}),
  storySeen: (id) => socialHttp.post(`/api/social/stories/${encodeURIComponent(id)}/seen`, {}),
  storyViewers: (id) => socialHttp.get(`/api/social/stories/${encodeURIComponent(id)}/viewers`),
  dropHighlight: (id) => gloobalApiClient.delete(socialAs(`/api/social/highlights/${encodeURIComponent(id)}`)),
  post: (body) => socialHttp.post("/api/social/posts", body, { timeoutMs: GLOOBAL_API_COLD_START_TIMEOUT_MS }),
  myItems: () => socialHttp.get("/api/social/my-items"),
  // The heart: likes, comments and new followers for you.
  activity: () => socialHttp.get("/api/social/activity"),
  activityCount: () => socialHttp.get("/api/social/activity?count=1"),
  activitySeen: () => socialHttp.post("/api/social/activity/seen", {}),
  // Your social profiles, each off until you turn it on.
  accounts: () => gloobalApiClient.get("/api/social/accounts"),
  setOn: (as, on) => gloobalApiClient.post(`/api/social/on?as=${encodeURIComponent(as || "self")}`, { on }),
  // Saved posts in collections of your own: Funny, Movies, Must watch…
  collections: (post) => socialHttp.get(`/api/social/collections${post ? `?post=${encodeURIComponent(post)}` : ""}`),
  newCollection: (name, emoji, post) => socialHttp.post("/api/social/collections", { name, emoji, post: post || undefined }),
  editCollection: (id, body) => gloobalApiClient.put(socialAs(`/api/social/collections/${encodeURIComponent(id)}`), body),
  dropCollection: (id) => gloobalApiClient.delete(socialAs(`/api/social/collections/${encodeURIComponent(id)}`)),
  collect: (id, post, on) => socialHttp.post(`/api/social/collections/${encodeURIComponent(id)}/posts`, { post, on }),
  collection: (id) => socialHttp.get(`/api/social/collections/${encodeURIComponent(id)}`),
  copyCollection: (id) => socialHttp.post(`/api/social/collections/${encodeURIComponent(id)}/copy`, {}),
  // Shared with me: a post sent to a person lands on their shelf in Saved.
  share: (id, to) => socialHttp.post(`/api/social/posts/${encodeURIComponent(id)}/share`, { to }),
  shareCan: (to) => socialHttp.post("/api/social/shared/can", { to }),
  shared: () => socialHttp.get("/api/social/shared"),
  sharedCount: () => socialHttp.get("/api/social/shared?count=1"),
  sharedSeen: () => socialHttp.post("/api/social/shared/seen", {}),
  sharedDrop: (postId) => gloobalApiClient.delete(socialAs(`/api/social/shared/${encodeURIComponent(postId)}`))
};
// Names to start a collection with, one tap each.
var SOCIAL_COLLECTION_IDEAS = [["😂", "Funny"], ["🎬", "Movies"], ["⭐", "Must watch"], ["🔁", "Rewatch"], ["📚", "Learning"], ["🍳", "Recipes"], ["🎵", "Music"], ["✈️", "Travel"]];
var SOCIAL_COLLECTION_EMOJI = ["📁", "😂", "🎬", "⭐", "🔁", "📚", "🍳", "🎵", "✈️", "💪", "❤️", "🔥"];
// The link a collection is shared by: opens it in Helloo.
function socialCollectionLink(id) { return `${typeof HELLOO_SITE === "string" ? HELLOO_SITE : "https://gloobalhelloo.netlify.app"}/?collection=${encodeURIComponent(id)}`; }
// "now", "5m", "3h", "2d", or a date.
function socialAgo(at) {
  const s = Math.max(0, (Date.now() - new Date(at).getTime()) / 1000);
  if (s < 60) return "now"; if (s < 3600) return `${Math.floor(s / 60)}m`; if (s < 86400) return `${Math.floor(s / 3600)}h`; if (s < 7 * 86400) return `${Math.floor(s / 86400)}d`;
  return new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}
// A horizontal swipe on the page, unless it started on something that
// scrolls sideways itself (photos, the status row, chips).
function socialSideScroller(el) {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if ((cs.overflowX === "auto" || cs.overflowX === "scroll") && n.scrollWidth > n.clientWidth + 2) return true;
  }
  return false;
}
var SOCIAL_TOPICS = [["food", "🍛", "Food", "#FFEDD5"], ["learn", "📚", "Learn", "#DCFCE7"], ["shops", "🛍️", "Shops", "#FCE7F3"], ["sports", "🏏", "Sports", "#DBEAFE"], ["music", "🎵", "Music", "#E0E7FF"], ["travel", "✈️", "Travel", "#CCFBF1"], ["fun", "😂", "Fun", "#FEF3C7"], ["work", "💼", "Work", "#F3E8FF"]];
// Hashtags to start from, by topic. Anybody can write their own.
var SOCIAL_TAG_IDEAS = { "": ["today", "mylife", "india", "local"], food: ["chai", "streetfood", "homemade", "thali", "foodie"], learn: ["learn", "howto", "tips", "study"], shops: ["newarrival", "offer", "handmade", "shoplocal"], sports: ["cricket", "fitness", "matchday", "gym"], music: ["music", "singing", "cover", "dance"], travel: ["travel", "mountains", "roadtrip", "himachal"], fun: ["funny", "comedy", "friends", "memes"], work: ["work", "business", "startup", "hiring"] };
var SOCIAL_TAG_RE = /#([\p{L}\p{M}\p{N}_]{2,30})/gu;
function socialTagsIn(text) { const out = []; for (const m of String(text || "").matchAll(SOCIAL_TAG_RE)) { const t = m[1].toLowerCase(); if (!out.includes(t)) out.push(t); } return out.slice(0, 10); }
// The categories a person chose to see in Explore, kept on this phone.
var SOCIAL_SEE_KEY = "helloo.social.see";
function socialSeeRead() { try { const v = JSON.parse(localStorage.getItem(SOCIAL_SEE_KEY) || "[]"); return Array.isArray(v) ? v.filter((k) => SOCIAL_TOPICS.some((t) => t[0] === k)) : []; } catch (e) { return []; } }
function socialSeeWrite(v) { try { localStorage.setItem(SOCIAL_SEE_KEY, JSON.stringify(v)); } catch (e) { /* private window: kept for this visit only */ } }
async function socialCopy(text, onToast) { try { await navigator.clipboard.writeText(text); onToast("Copied"); } catch (e) { onToast("Couldn't copy that."); } }
var SOCIAL_VIDEO_MAX = 8 * 1024 * 1024;
var SOCIAL_PHOTO_MAX = 700 * 1024;
// Sealed: post media opens only with the signed-in viewer's pass (GLOOBAL
// features/viewpass). No pass yet → no address, nothing asked anonymously.
// Follows are per face: the person and the shop on one account apart.
function socialFollowKey(card) { return `${card.accountId}:${card.side === "shop" ? "shop" : "self"}`; }
function socialMediaSrc(m) { return m && m.url ? gloobalSealedSrc(m.url) : ""; }
// A profile's own picture or cover: shown to anyone signed in, with no
// "Confirm it's you" first (it is a face beside a name, not a post). Asked
// for once per picture as data inside the signed-in request, then kept.
var socialFaceCache = new Map(); // id -> data URL | Promise
// The cover a person or shop set on Social, for Helloo's own profile pages.
var socialCoverCache = new Map(); // "id:side" -> cover | Promise
function useSocialCoverOf(gloobalId, side) {
  const key = gloobalId ? `${gloobalId}:${side === "shop" ? "shop" : "self"}` : "";
  const known = key ? socialCoverCache.get(key) : null;
  const [cover, setCover] = useStateH40(known && !known.then ? known : null);
  useEffectH40(() => {
    if (!key) { setCover(null); return undefined; }
    let live = true;
    const have = socialCoverCache.get(key);
    if (have && !have.then) { setCover(have); return undefined; }
    const wait = have || socialHttp.get(`/api/social/cover/${encodeURIComponent(gloobalId)}?side=${side === "shop" ? "shop" : "self"}`).then((r) => { const c = (r && r.cover) || false; socialCoverCache.set(key, c); return c; }).catch(() => { socialCoverCache.delete(key); return false; });
    if (!have) socialCoverCache.set(key, wait);
    wait.then((c) => { if (live) setCover(c || null); });
    return () => { live = false; };
  }, [key]);
  return useSocialFaceSrc(cover || null);
}
function useSocialFaceSrc(m) {
  const id = m && m.id ? String(m.id) : "";
  const sealed = socialMediaSrc(m);
  const known = id ? socialFaceCache.get(id) : "";
  const [data, setData] = useStateH40(typeof known === "string" ? known : "");
  useEffectH40(() => {
    if (!id) { setData(""); return undefined; }
    let live = true;
    const have = socialFaceCache.get(id);
    if (typeof have === "string") { setData(have); return undefined; }
    const wait = have || socialHttp.get(`/api/social/media/${encodeURIComponent(id)}/face`).then((r) => { const d = (r && r.data) || ""; socialFaceCache.set(id, d); return d; }).catch(() => { socialFaceCache.delete(id); return ""; });
    if (!have) socialFaceCache.set(id, wait);
    wait.then((d) => { if (live) setData(d); });
    return () => { live = false; };
  }, [id]);
  return data || sealed;
}
// (9 Dec) At most four characters, whatever the number: 999, 1.2K, 999K,
// 1M, 12M, 1.2B, 999T+. Always rounded DOWN (1,999 is 1.9K, 999,999 is
// 999K), so a count never shows more than it is and never rolls over into
// "1000K". Nothing below zero, no fractions.
function socialCount(n) {
  const v = Math.max(0, Math.floor(Number(n) || 0));
  if (v < 1000) return String(v);
  for (const [unit, size] of [["K", 1e3], ["M", 1e6], ["B", 1e9], ["T", 1e12]]) {
    const x = v / size;
    const r = x < 10 ? Math.floor(x * 10) / 10 : Math.floor(x);
    if (r < 1000) return `${r}${unit}`;
  }
  return "999T+";
}
// A picture from the phone, made small enough to send: longest side 1440,
// JPEG, quality stepping down until it fits.
function socialShrinkPhoto(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, 1440 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.85, 0.75, 0.65, 0.55, 0.45]) {
        const data = c.toDataURL("image/jpeg", q);
        if (data.length * 0.75 < SOCIAL_PHOTO_MAX) return resolve(data);
      }
      reject(new Error("That picture is too big."));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That file is not a picture we can read.")); };
    img.src = url;
  });
}
function socialReadFile(file) {
  return new Promise((resolve, reject) => { const r = new FileReader(); r.onload = () => resolve(String(r.result)); r.onerror = () => reject(new Error("Couldn't read that file.")); r.readAsDataURL(file); });
}

// ── Small pieces ────────────────────────────────────────────────────────
function SocialFace({ card, photos, size = 38 }) {
  // A person's own Social picture, when they chose one; else their GLOOBAL
  // face (or a shop's logo), as everywhere else.
  const own = useSocialFaceSrc(card && card.picture);
  if (own) return <span data-testid="social-own-picture" style={{ width: size, height: size, borderRadius: "50%", overflow: "hidden", display: "inline-flex", flexShrink: 0, background: T.surfaceSunk }}><img src={own} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /></span>;
  return <HellooAvatar person={hellooPersonFrom(card, photos)} size={size} flag={false} />;
}
function SocialName({ card, size = 14, color }) {
  const label = card.handle ? card.handle : card.name;
  return <span style={{ display: "inline-flex", alignItems: "center", gap: 4, minWidth: 0, maxWidth: "100%" }}><span style={{ fontSize: size, fontWeight: 800, color: color || T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</span><HellooBadge tier={card.badge || 1} size={size} /></span>;
}
// A caption with its #hashtags as things to tap.
// A caption or comment: #hashtags open Explore for that tag, and "@Name"
// (the people the writer picked) opens that profile.
// (10 Dec) A post's hashtags do their work out of sight: they put the post
// in its topic and in search (the server reads them from the text), but
// the post shows only the words. A caption that was only hashtags shows
// nothing.
function socialCaptionShown(text) {
  return String(text || "")
    .replace(/(^|[^\p{L}\p{M}\p{N}_&])#[\p{L}\p{M}\p{N}_]{2,30}(?![\p{L}\p{M}\p{N}_])/gu, "$1")
    .split("\n").map((l) => l.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/g, "")).join("\n")
    .replace(/\n{3,}/g, "\n\n").trim();
}
function SocialCaption({ text, onTag, color, mentions, onMention, showTags = false }) {
  if (!showTags) text = socialCaptionShown(text);
  const who = (mentions || []).filter((m) => m && m.label).sort((a, b) => b.label.length - a.label.length);
  const esc = (v) => v.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const re = new RegExp(`(${who.map((m) => esc("@" + m.label)).concat(["#[\\p{L}\\p{M}\\p{N}_]{2,30}"]).join("|")})`, "gu");
  const link = { border: "none", background: "none", padding: 0, margin: 0, font: "inherit", fontWeight: 800, color: color || T.accent, cursor: "pointer" };
  return String(text || "").split(re).map((part, i) => {
    if (!part) return null;
    if (part[0] === "#" && part.length > 2 && onTag) return <button key={i} onClick={(e) => { e.stopPropagation(); onTag(part.slice(1).toLowerCase()); }} data-testid="social-hashtag" className="v2-tap" style={link}>{part}</button>;
    const m = part[0] === "@" ? who.find((x) => "@" + x.label === part) : null;
    if (m) return <button key={i} onClick={(e) => { e.stopPropagation(); if (onMention) onMention(m); }} data-testid="social-mention" className="v2-tap" style={link}>{part}</button>;
    return part;
  });
}
// While you type "@na…": the people it could be. Tap one and the name goes
// in, and they will be told you mentioned them.
function SocialMentionPick({ text, onText, picked, onPicked, photos, dark = false }) {
  const m = /(^|\s)@([^\s@]{2,24})$/u.exec(text || "");
  const q = m ? m[2] : "";
  const [found, setFound] = useStateH40([]);
  useEffectH40(() => { if (!q) { setFound([]); return undefined; } let live = true; const t = setTimeout(() => { socialApi.search(q).then((r) => { if (live) setFound((r.people || []).slice(0, 6)); }).catch(() => { if (live) setFound([]); }); }, 220); return () => { live = false; clearTimeout(t); }; }, [q]);
  if (!q || !found.length) return null;
  const pick = (c) => { const label = c.handle || c.name; onText(text.slice(0, text.length - q.length - 1) + "@" + label + " "); onPicked([...(picked || []).filter((x) => !(x.accountId === c.accountId && x.side === c.side)), { accountId: c.accountId, side: c.side, label }]); setFound([]); };
  return <div data-testid="social-mention-pick" style={{ display: "flex", gap: 8, overflowX: "auto", padding: "8px 0 2px" }}>{found.map((c) => <button key={c.accountId + c.side} onClick={() => pick(c)} data-testid="social-mention-option" className="v2-tap" style={{ flexShrink: 0, display: "inline-flex", alignItems: "center", gap: 7, padding: "5px 11px 5px 5px", borderRadius: 999, border: "none", background: dark ? "rgba(255,255,255,0.14)" : T.surfaceAlt, cursor: "pointer", fontFamily: T.fontBody, maxWidth: 220 }}><SocialFace card={c} photos={photos} size={26} /><span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 13, fontWeight: 800, color: T.ink }}>{c.handle || c.name}</span><HellooBadge tier={c.badge || 1} size={12} /></button>)}</div>;
}
const socialMentionsFor = (picked, text) => (picked || []).filter((m) => String(text || "").includes("@" + m.label));
function SocialChip({ on, onClick, children, testid, label }) {
  return <button onClick={onClick} aria-pressed={on} aria-label={label} data-testid={testid} className="v2-tap" style={{ flexShrink: 0, padding: "8px 12px", borderRadius: 14, border: "none", background: on ? T.accentSoft : T.surfaceAlt, color: on ? T.accent : T.inkSoft, boxShadow: on ? `inset 0 0 0 1.5px ${T.accent}` : "none", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, whiteSpace: "nowrap", display: "inline-flex", alignItems: "center", gap: 5 }}>{children}</button>;
}
function SocialTile({ post, onOpen, tall }) {
  const m = (post.media || [])[0];
  const src = socialMediaSrc(m);
  return <button onClick={() => onOpen(post)} className="v2-tap" data-testid="social-tile" aria-label={post.caption || "Post"} style={{ position: "relative", display: "block", width: "100%", height: "100%", border: "none", padding: 0, margin: 0, borderRadius: HELLOO_THUMB_RADIUS, overflow: "hidden", background: T.surfaceAlt, cursor: "pointer", gridRow: tall ? "span 2" : undefined }}>
    {m && m.kind === "video" ? <video src={src + "#t=0.1"} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <img src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />}
    <span style={{ position: "absolute", left: 7, bottom: 6, display: "inline-flex", alignItems: "center", gap: 3, fontSize: 11.5, fontWeight: 800, color: "#fff", textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}><SxViews size={12} color="#fff" strokeWidth={2.6} />{socialCount(post.views || 0)}</span>{m && m.kind === "video" ? <span style={{ position: "absolute", left: 7, top: 6, display: "flex", filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.5))" }}><HlPlay size={13} color="#fff" fill="#fff" /></span> : null}
    {(post.media || []).length > 1 ? <span style={{ position: "absolute", right: 6, top: 6, fontSize: 10.5, fontWeight: 800, color: "#fff", background: "rgba(0,0,0,0.4)", borderRadius: 999, padding: "2px 6px" }}>{post.media.length}</span> : null}
  </button>;
}
function SocialGrid({ posts, onOpen, masonry }) {
  return <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gridAutoRows: masonry ? 124 : 150, gap: 3, padding: "0 3px" }}>{posts.map((p, i) => <div key={p.id} style={{ gridRow: masonry && i % 5 === 0 ? "span 2" : undefined }}><SocialTile post={p} onOpen={onOpen} /></div>)}</div>;
}
// ── PAYING TO WATCH A LONG VIDEO (10 Dec 2026) ─────────────────────────
// A maker prices a long video: free, per second (shown a minute at a time,
// never more than their "most"), or one price for a while or for good.
// The viewer sees what it costs and what their balance covers, says yes
// once with their PIN, and pays ONCE: for the seconds played when they
// stop, or the one price. The maker's Creator Share comes back to them.
function socialClock(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const r = s % 60;
  return h ? `${h}:${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}` : `${m}:${String(r).padStart(2, "0")}`;
}
function socialLong(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60);
  if (h) return m ? `${h} hr ${m} min` : `${h} hr`;
  if (m) return `${m} min`;
  return `${s} sec`;
}
function socialCostOf(seconds, perMinute, cap) {
  const raw = Math.round(((Math.max(0, seconds) * perMinute) / 60) * 100) / 100;
  return cap > 0 ? Math.min(raw, cap) : raw;
}
function socialAccessText(hours) {
  const h = Number(hours) || 0;
  if (!h) return "yours for good";
  if (h % 24 === 0) return `for ${h / 24} day${h === 24 ? "" : "s"}`;
  return `for ${h} hours`;
}
// The short price on a video: "₹0.50/min" or "₹49".
function socialPriceLabel(pay) {
  if (!pay || !pay.mode || pay.mode === "free") return "";
  return pay.mode === "second" ? `${hellooMoneyText(pay.perMinute, pay.currency)}/min` : hellooMoneyText(pay.price, pay.currency);
}
function SocialPriceChip({ pay, dark = false }) {
  const label = socialPriceLabel(pay);
  if (!label) return null;
  return <span data-testid="social-price-chip" style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 26, padding: "0 10px", borderRadius: 999, background: dark ? "rgba(0,0,0,0.5)" : "#FEF3C7", color: dark ? "#fff" : "#92400E", fontSize: 12, fontWeight: 800, whiteSpace: "nowrap", backdropFilter: dark ? "blur(10px)" : undefined, WebkitBackdropFilter: dark ? "blur(10px)" : undefined }}><SxCoins size={13} color={dark ? "#FACC15" : "#B45309"} />{label}</span>;
}

// Posting a long video: its price.
var SOCIAL_ACCESS_CHOICES = [[0, "For good"], [24, "1 day"], [48, "2 days"], [168, "7 days"], [720, "30 days"]];
function SocialPriceEditor({ value, onChange }) {
  const v = value || { mode: "free" };
  const set = (patch) => onChange(Object.assign({}, v, patch));
  const field = (label, key, hint) => <label style={{ display: "flex", flexDirection: "column", gap: 5, flex: 1, minWidth: 0 }}><span style={{ fontSize: 12, fontWeight: 800, color: T.inkSoft }}>{label}</span><input inputMode="decimal" value={v[key] || ""} onChange={(e) => set({ [key]: e.target.value.replace(/[^0-9.]/g, "").slice(0, 9) })} placeholder={hint} data-testid={`social-price-${key}`} style={{ height: 44, boxSizing: "border-box", borderRadius: 12, border: `1px solid ${T.line}`, background: HT.cardBg || T.surface, padding: "0 12px", fontSize: 16, fontWeight: 800, color: T.ink, fontFamily: T.fontBody, outline: "none", width: "100%" }} /></label>;
  const per = Number(v.perMinute) || 0; const cap = Number(v.cap) || 0;
  return <HellooCard style={{ padding: 14 }}><div data-testid="social-price-editor">
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 800, color: T.inkSoft, marginBottom: 10 }}><SxCoins size={14} color={T.inkSoft} />Price to watch</div>
    <div role="radiogroup" aria-label="Price to watch" style={{ display: "flex", gap: 6, padding: 4, borderRadius: 16, background: T.surfaceAlt }}>{[["free", "Free"], ["second", "Per second"], ["once", "One price"]].map(([k, l]) => { const on = (v.mode || "free") === k; return <button key={k} type="button" role="radio" aria-checked={on} data-testid={`social-price-mode-${k}`} onClick={() => set({ mode: k })} className="v2-tap" style={{ flex: 1, height: 38, borderRadius: 12, border: "none", background: on ? (HT.cardBg || T.surface) : "transparent", boxShadow: on ? "0 1px 4px rgba(0,0,0,0.12)" : "none", color: on ? T.ink : T.inkSoft, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{l}</button>; })}</div>
    {v.mode === "second" ? <>
      <div style={{ display: "flex", gap: 10, marginTop: 12 }}>{field("A minute", "perMinute", "0.50")}{field("Most for the whole video", "cap", "30")}</div>
      <div style={{ marginTop: 10, fontSize: 12.5, color: T.inkSoft, lineHeight: 1.45 }}>{per > 0 ? `Viewers pay by the second, only while it plays — 10 sec is ${socialCostOf(10, per, 0).toFixed(2)}.` : "Viewers pay by the second, only while it plays."} {cap > 0 ? `Nobody pays more than ${cap} for it in all; after that it's theirs.` : "Set the most anyone pays in all."}</div>
    </> : null}
    {v.mode === "once" ? <>
      <div style={{ display: "flex", gap: 10, marginTop: 12 }}>{field("Price", "price", "49")}</div>
      <div style={{ fontSize: 12, fontWeight: 800, color: T.inkSoft, margin: "12px 0 6px" }}>They can watch it</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{SOCIAL_ACCESS_CHOICES.map(([h, l]) => <SocialChip key={h} on={(Number(v.accessHours) || 0) === h} onClick={() => set({ accessHours: h })} testid={`social-access-${h}`}>{l}</SocialChip>)}</div>
    </> : null}
    {v.mode === "free" ? <div style={{ marginTop: 10, fontSize: 12.5, color: T.inkSoft, lineHeight: 1.45 }}>Anyone can watch. Put a free reel in front of a paid video as its trailer.</div> : <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 10, fontSize: 12, color: T.inkSoft, lineHeight: 1.45 }}><HlShield size={14} color={HT.free} style={{ flexShrink: 0, marginTop: 1 }} />The money comes straight to you. Your Creator Share, if you set one, goes back to the viewer.</div>}
  </div></HellooCard>;
}
function socialPayFromEditor(v) {
  if (!v || v.mode === "free") return { mode: "free" };
  if (v.mode === "second") return { mode: "second", perMinute: Number(v.perMinute) || 0, cap: Number(v.cap) || 0 };
  return { mode: "once", price: Number(v.price) || 0, accessHours: Number(v.accessHours) || 0 };
}
function socialPayEditorError(v) {
  if (!v || v.mode === "free") return "";
  if (v.mode === "second") { if (!(Number(v.perMinute) > 0)) return "Set what a minute costs."; if (!(Number(v.cap) > 0)) return "Set the most anyone pays for the whole video."; return ""; }
  return Number(v.price) > 0 ? "" : "Set the price.";
}

// Before a priced video plays: what it costs and what your balance covers.
function SocialWatchGate({ post, quote, access, busy = false, err = "", onWatch, onBack }) {
  const a = post.author || {};
  const q = quote || {};
  const w = q.wallet || {};
  const per = q.mode === "second";
  const cur = q.currency || (post.pay && post.pay.currency);
  const ended = access && access.why === "ended";
  const short = w.sameMoney === false ? "Paid videos work between people with the same money for now." : per ? (!(w.seconds >= 1) ? "Your balance is empty. Add money to watch." : "") : (w.enough === false ? "Your balance is less than the price. Add money to watch." : "");
  const title = String(post.caption || "").split("\n")[0].slice(0, 80);
  const row = (label, value, testid, strong) => <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between", gap: 12, padding: "9px 0", borderTop: `1px solid rgba(255,255,255,0.12)` }}><span style={{ fontSize: 13, color: "rgba(255,255,255,0.72)" }}>{label}</span><span data-testid={testid} style={{ fontSize: strong ? 17 : 14, fontWeight: 900, color: "#fff", textAlign: "right" }}>{value}</span></div>;
  return <div data-testid="social-watch-gate" onClick={(e) => e.stopPropagation()} style={{ position: "absolute", inset: 0, zIndex: 5, display: "flex", flexDirection: "column", justifyContent: "flex-end", background: "radial-gradient(120% 80% at 50% 0%, #1f2a44 0%, #05070d 70%)", color: "#fff", fontFamily: T.fontBody }}>
    <div style={{ padding: "0 18px calc(22px + env(safe-area-inset-bottom, 0px))" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}><HellooAvatar person={a} size={40} flag={false} /><span style={{ minWidth: 0 }}><span style={{ display: "block", fontSize: 14.5, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.handle || a.name}</span><span style={{ display: "block", fontSize: 12, color: "rgba(255,255,255,0.65)" }}>{q.duration ? `Video · ${socialLong(q.duration)}` : "Video"}</span></span></div>
      {title ? <div style={{ fontSize: 22, fontWeight: 900, fontFamily: T.fontDisplay, lineHeight: 1.2, marginBottom: 14 }}>{title}</div> : null}
      <div data-testid="social-watch-price" style={{ padding: "4px 14px", borderRadius: 18, background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.12)" }}>
        {per ? <>
          {row("Price", `${hellooMoneyText(q.perMinute, cur)} a minute`, "social-watch-rate", true)}
          {row(q.duration ? "Whole video" : "Most you'll pay", hellooMoneyText(q.paidSoFar > 0 ? q.mostLeft : q.wholeCost, cur), "social-watch-whole")}
          {q.paidSoFar > 0 ? row("Paid already", hellooMoneyText(q.paidSoFar, cur), "social-watch-paid") : null}
          {row("Your balance", hellooMoneyText(w.balance || 0, w.currency || cur), "social-watch-balance")}
          {!short ? row("You can watch", w.coversWhole ? "the whole video" : socialLong(w.seconds), "social-watch-covers") : null}
        </> : <>
          {row("Price", hellooMoneyText(q.price, cur), "social-watch-rate", true)}
          {row("Yours", socialAccessText(q.accessHours), "social-watch-access")}
          {row("Your balance", hellooMoneyText(w.balance || 0, w.currency || cur), "social-watch-balance")}
        </>}
      </div>
      <div style={{ fontSize: 12.5, color: "rgba(255,255,255,0.7)", lineHeight: 1.45, margin: "12px 2px 14px" }}>{per ? "Paid by the second, only while it plays. One payment when you stop — never more than the whole video." : ended ? "Your time to watch this has ended. Buy again to watch." : "One payment now. Nothing more after that."}{" "}Paid to {a.handle || (a.name || "").split(" ")[0] || "the maker"} straight from your GLOOBAL balance.</div>
      {short || err ? <div role="alert" style={{ fontSize: 13.5, fontWeight: 800, color: "#FCD34D", marginBottom: 12 }}>{err || short}</div> : null}
      <div style={{ display: "flex", gap: 10 }}>
        <button type="button" onClick={onBack} className="v2-tap" style={{ height: 52, padding: "0 18px", borderRadius: 16, border: "1px solid rgba(255,255,255,0.22)", background: "transparent", color: "#fff", fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Not now</button>
        <button type="button" data-testid="social-watch-go" disabled={busy || Boolean(short) || !quote} onClick={onWatch} className="v2-tap" style={{ flex: 1, height: 52, borderRadius: 16, border: "none", background: busy || short || !quote ? "rgba(255,255,255,0.25)" : "#FACC15", color: "#111", fontSize: 15.5, fontWeight: 900, cursor: busy || short ? "default" : "pointer", fontFamily: T.fontBody, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8 }}><SxPlay size={18} color="#111" fill="#111" />{busy ? "One moment…" : per ? "Watch" : `Buy · ${hellooMoneyText(q.price, cur).split(" | ")[0]}`}</button>
      </div>
    </div>
  </div>;
}

// A video that plays while it is on screen, muted until tapped.
//
// (9 Dec) Full screen (`controls`, the reels and the post viewer): one tap
// on the video opens the controls in the middle — sound, pause or play,
// start again, and Auto scroll when there is a next one to scroll to. A
// tap anywhere else, or 3 seconds of playing, puts them away. Pausing puts
// them away too and leaves a small play mark; tap again for the controls.
// A quick second tap is still a like (the viewer handles that), so one tap
// waits a moment before it opens anything.
// Auto scroll: the video plays once instead of looping, then the next one
// comes up. The choice is kept on this phone.
var socialAutoScrollKey = "helloo.reelsAutoScroll";
function socialAutoScrollSaved() { try { return localStorage.getItem(socialAutoScrollKey) === "1"; } catch (e) { return false; } }
function SocialVideo({ src, fill, muted, onMuted, controls = false, autoScroll = false, onAutoScroll = null, onEnded = null, onPlayed = null, stopNow = false }) {
  const ref = useRefH40(null);
  const userPaused = useRefH40(false);
  const [paused, setPaused] = useStateH40(false);
  const [open, setOpen] = useStateH40(false);
  const tapTimer = useRefH40(null);
  const hideTimer = useRefH40(null);
  useEffectH40(() => {
    const v = ref.current;
    if (!v || typeof IntersectionObserver === "undefined") return undefined;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && e.intersectionRatio > 0.6) { if (!userPaused.current) v.play().catch(() => {}); } else { v.pause(); setOpen(false); } }, { threshold: [0, 0.6, 1] });
    io.observe(v);
    return () => io.disconnect();
  }, [src]);
  useEffectH40(() => () => { clearTimeout(tapTimer.current); clearTimeout(hideTimer.current); }, []);
  // A paid video: count only the seconds that actually play (a jump by
  // seeking is not watching), and stop when told (the balance ran out).
  const lastT = useRefH40(null);
  const onTime = () => { const v = ref.current; if (!v || !onPlayed) return; const t = v.currentTime; const prev = lastT.current; lastT.current = t; if (prev === null || v.paused) return; const d = t - prev; if (d > 0 && d < 1.5) onPlayed(d); };
  useEffectH40(() => { if (stopNow && ref.current) { userPaused.current = true; ref.current.pause(); } }, [stopNow]);
  // Open while playing: put away after 3 seconds. Open while paused: stays.
  useEffectH40(() => { clearTimeout(hideTimer.current); if (open && !paused) hideTimer.current = setTimeout(() => setOpen(false), 3000); return () => clearTimeout(hideTimer.current); }, [open, paused, muted, autoScroll]);
  const playPause = () => { const v = ref.current; if (!v) return; if (v.paused) { userPaused.current = false; v.play().catch(() => {}); } else { userPaused.current = true; v.pause(); setOpen(false); } };
  const replay = () => { const v = ref.current; if (!v) return; userPaused.current = false; try { v.currentTime = 0; } catch (e) { /* fine */ } v.play().catch(() => {}); };
  const onTap = () => {
    if (!controls) { onMuted(!muted); return; }
    if (tapTimer.current) { clearTimeout(tapTimer.current); tapTimer.current = null; return; } // a double tap: a like
    tapTimer.current = setTimeout(() => { tapTimer.current = null; setOpen((o) => !o); }, 300);
  };
  const stop = (fn) => (e) => { e.stopPropagation(); fn(); };
  const round = (big) => ({ width: big ? 72 : 52, height: big ? 72 : 52, borderRadius: "50%", border: "1px solid rgba(255,255,255,0.18)", background: "rgba(0,0,0,0.42)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, flexShrink: 0 });
  const ended = () => { if (autoScroll && onEnded) onEnded(); };
  return <div onClick={onTap} style={{ position: "relative", width: "100%", height: "100%", background: "#000" }}>
    <video ref={ref} src={src} muted={muted} loop={!(controls && autoScroll && onEnded)} playsInline preload="metadata" onPlay={() => { setPaused(false); lastT.current = ref.current ? ref.current.currentTime : null; }} onPause={() => setPaused(true)} onEnded={ended} onTimeUpdate={onTime} onSeeked={() => { lastT.current = ref.current ? ref.current.currentTime : null; }} style={{ width: "100%", height: "100%", objectFit: fill ? "cover" : "contain", display: "block" }} />
    {!controls ? <button onClick={stop(() => onMuted(!muted))} aria-label={muted ? "Sound on" : "Sound off"} className="v2-tap" style={{ position: "absolute", right: 12, bottom: 12, width: 34, height: 34, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>{muted ? <SxMute size={16} color="#fff" /> : <SxSound size={16} color="#fff" />}</button> : null}
    {controls && paused && !open ? <span data-testid="social-video-paused" aria-hidden="true" style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%, -50%)", zIndex: 4, width: 64, height: 64, borderRadius: "50%", background: "rgba(0,0,0,0.32)", display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}><SxPlay size={30} color="#fff" fill="#fff" style={{ marginLeft: 3 }} /></span> : null}
    {controls && open ? <div data-testid="social-video-controls" onClick={(e) => { e.stopPropagation(); setOpen(false); }} style={{ position: "absolute", inset: 0, zIndex: 4, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 18, background: "rgba(0,0,0,0.18)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
        <button type="button" data-testid="social-video-sound" onClick={stop(() => onMuted(!muted))} aria-label={muted ? "Sound on" : "Sound off"} className="v2-tap" style={round(false)}>{muted ? <SxMute size={22} color="#fff" /> : <SxSound size={22} color="#fff" />}</button>
        <button type="button" data-testid="social-video-play" onClick={stop(playPause)} aria-label={paused ? "Play" : "Pause"} className="v2-tap" style={round(true)}>{paused ? <SxPlay size={32} color="#fff" fill="#fff" style={{ marginLeft: 4 }} /> : <SxPause size={32} color="#fff" fill="#fff" />}</button>
        <button type="button" data-testid="social-video-replay" onClick={stop(replay)} aria-label="Start again" className="v2-tap" style={round(false)}><SxReplay size={22} color="#fff" /></button>
      </div>
      {onAutoScroll && onEnded ? <button type="button" role="switch" aria-checked={autoScroll} data-testid="social-video-autoscroll" onClick={stop(() => onAutoScroll(!autoScroll))} className="v2-tap" style={{ display: "inline-flex", alignItems: "center", gap: 10, height: 40, padding: "0 8px 0 14px", borderRadius: 999, border: "1px solid rgba(255,255,255,0.18)", background: "rgba(0,0,0,0.42)", backdropFilter: "blur(12px)", WebkitBackdropFilter: "blur(12px)", color: "#fff", fontSize: 13.5, fontWeight: 800, fontFamily: T.fontBody, cursor: "pointer" }}>
        <SxAutoNext size={17} color="#fff" />Auto scroll
        <span aria-hidden="true" style={{ position: "relative", width: 38, height: 22, borderRadius: 999, background: autoScroll ? "#22C55E" : "rgba(255,255,255,0.28)", transition: "background 160ms" }}><span style={{ position: "absolute", top: 2, left: autoScroll ? 18 : 2, width: 18, height: 18, borderRadius: "50%", background: "#fff", transition: "left 160ms" }} /></span>
      </button> : null}
    </div> : null}
  </div>;
}
// The item a post is selling. Its CEL button is the one way to pay from a
// post: it opens the shop with this item picked. Sold out (or taken off
// the shop's list): it says so and has no button.
function SocialTagCard({ tag, onShopItem }) {
  return <span style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 8px 8px 12px", borderRadius: 18, background: "rgba(255,255,255,0.94)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", boxShadow: "0 10px 26px -14px rgba(0,0,0,0.5)", minWidth: 0 }}><HlStore size={18} color={T.accent} style={{ flexShrink: 0 }} /><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 13, fontWeight: 800, color: "#111", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{tag.title}</span><span style={{ display: "block", fontSize: 12, fontWeight: 800, color: T.accent, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{hellooMoneyText(tag.price, tag.currency)}</span></span>{tag.live === false ? <span data-testid="social-tag-soldout" style={{ height: 36, padding: "0 12px", borderRadius: 999, background: "rgba(0,0,0,0.07)", color: "#555", display: "flex", alignItems: "center", fontSize: 12.5, fontWeight: 800, flexShrink: 0, whiteSpace: "nowrap" }}>Sold out</span> : <button onClick={(e) => { e.stopPropagation(); onShopItem(tag); }} data-testid="social-tag-pay" className="v2-tap" style={{ height: 36, padding: "0 14px", borderRadius: 999, border: "none", background: T.gradButton, color: HT.onAccent || "#fff", display: "flex", alignItems: "center", fontSize: 13, fontWeight: 800, cursor: "pointer", flexShrink: 0, fontFamily: T.fontBody, whiteSpace: "nowrap" }}>CEL | {hellooCelSign(tag.currency)}</button>}</span>;
}

// ── THE SHOP SIDE (14 Dec 2026, the founder: "a social feed, not a
// commerce feed") ─────────────────────────────────────────────────────
// Shops followed the way people are: their story, their work, what they
// reach. How a shop is doing, from public or total numbers only: here
// since when, followers gained and posts made this month. Never sales.
function socialShopNowWords(now) {
  if (!now) return [];
  const out = [];
  if (now.since) out.push({ k: "since", text: `On GLOOBAL since ${now.since}` });
  if (now.followersMonth > 0) out.push({ k: "followers", text: `+${socialCount(now.followersMonth)} ${now.followersMonth === 1 ? "follower" : "followers"} this month`, up: true });
  if (now.postsMonth > 0) out.push({ k: "posts", text: `${socialCount(now.postsMonth)} ${now.postsMonth === 1 ? "post" : "posts"} this month`, up: true });
  return out;
}
function SocialShopNow({ now, testid, small = false }) {
  const words = socialShopNowWords(now);
  if (!words.length) return null;
  return <div data-testid={testid} style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: small ? 6 : 9 }}>{words.map((w) => <span key={w.k} data-k={w.k} style={{ display: "inline-flex", alignItems: "center", gap: 4, height: small ? 20 : 22, padding: "0 8px", borderRadius: 999, background: w.up ? hexToRgba("#059669", 0.1) : (T.surfaceAlt || T.surface), color: w.up ? "#059669" : T.inkSoft, fontSize: small ? 10.5 : 11, fontWeight: 800, whiteSpace: "nowrap" }}>{w.up ? <SxTrend size={12} strokeWidth={2.6} /> : null}{w.text}</span>)}</div>;
}
// A shop's question to other shops, its latest answer under it.
function SocialAskCard({ post, photos, act }) {
  const a = post.author;
  const n = post.comments || 0;
  return <div data-testid="social-ask" style={{ margin: "12px 16px 4px", padding: "12px 14px", borderRadius: HELLOO_MEDIA_RADIUS, background: HT.cardBg || T.surface, border: `1px solid ${T.line}` }}>
    <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.8, textTransform: "uppercase", color: T.inkFaint }}>Ask shops</div>
    <div style={{ display: "flex", gap: 10, marginTop: 8 }}>
      <button type="button" onClick={() => act.profile(a)} aria-label={a.handle || a.name} className="v2-tap" style={{ border: "none", background: "none", padding: 0, cursor: "pointer", alignSelf: "flex-start" }}><SocialFace card={a} photos={photos} size={34} /></button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: T.inkSoft }}><SocialName card={a} size={12.5} /></div>
        <div data-testid="social-ask-text" style={{ fontSize: 15, fontWeight: 800, color: T.ink, lineHeight: 1.35, marginTop: 2, overflowWrap: "anywhere" }}>{post.caption}</div>
        {post.answer ? <div data-testid="social-ask-answer" style={{ fontSize: 13, color: T.inkSoft, marginTop: 7, lineHeight: 1.45, overflowWrap: "anywhere" }}><b style={{ color: T.ink }}>{(post.answer.by && (post.answer.by.handle || post.answer.by.name)) || "A shop"}:</b> {post.answer.text}</div> : null}
      </div>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
      <span style={{ flex: 1, fontSize: 12.5, fontWeight: 700, color: T.inkSoft }}>{n ? `${socialCount(n)} ${n === 1 ? "answer" : "answers"}` : "No answers yet"}</span>
      <button type="button" data-testid="social-ask-reply" onClick={() => act.comments(post)} className="v2-tap" style={{ height: 32, padding: "0 14px", borderRadius: 999, border: "none", background: n ? (T.surfaceAlt || T.surface) : T.gradButton, color: n ? T.ink : (HT.onAccent || "#fff"), fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{n ? "See answers" : "Answer"}</button>
    </div>
  </div>;
}
// A followed shop's milestone: "turned 2", "1,000 followers". Cheer it.
function SocialMilestone({ m, photos, act, onCheered }) {
  const [busy, setBusy] = useStateH40(false);
  const shop = m.shop || {};
  const name = shop.handle || shop.name || "A shop";
  const title = m.kind === "years" ? `🎉 ${name} turned ${m.n} on GLOOBAL` : `🎉 ${name} reached ${socialCount(m.n)} followers`;
  const cheer = () => {
    if (busy) return; setBusy(true);
    const on = !m.cheered;
    onCheered(Math.max(0, m.cheers + (on ? 1 : -1)), on);
    socialApi.cheer(shop.gloobalId, m.key, on).then((r) => onCheered(r.cheers, r.cheered)).catch(() => onCheered(m.cheers, m.cheered)).finally(() => setBusy(false));
  };
  return <div data-testid="social-milestone" data-key={m.key} style={{ margin: "12px 16px 4px", padding: "12px 14px", borderRadius: HELLOO_MEDIA_RADIUS, background: HT.cardBg || T.surface, border: `1px solid ${T.line}` }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
      <button type="button" onClick={() => act.profile(shop)} aria-label={name} className="v2-tap" style={{ border: "none", background: "none", padding: 0, cursor: "pointer" }}><SocialFace card={shop} photos={photos} size={40} /></button>
      <div style={{ flex: 1, minWidth: 0 }}><div style={{ fontSize: 14, fontWeight: 900, color: T.ink }}>{title}</div>{m.story ? <div style={{ fontSize: 12.5, color: T.inkSoft, fontWeight: 600, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{m.story}</div> : null}</div>
    </div>
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10 }}>
      <span style={{ display: "inline-flex", alignItems: "center" }}>{(m.cheerFaces || []).map((c, i) => <span key={i} style={{ marginLeft: i ? -8 : 0, borderRadius: "50%", boxShadow: `0 0 0 2px ${HT.cardBg || T.surface}`, display: "inline-flex" }}><SocialFace card={c} photos={photos} size={22} /></span>)}</span>
      <span data-testid="social-milestone-count" style={{ flex: 1, fontSize: 12.5, fontWeight: 700, color: T.inkSoft }}>{m.cheers ? `${socialCount(m.cheers)} ${m.cheers === 1 ? "shop cheered" : "shops cheered"}` : "Be the first to cheer"}</span>
      <button type="button" data-testid="social-cheer" aria-pressed={Boolean(m.cheered)} onClick={cheer} className="v2-tap" style={{ height: 32, padding: "0 14px", borderRadius: 999, border: "none", background: m.cheered ? (T.surfaceAlt || T.surface) : T.gradButton, color: m.cheered ? T.ink : (HT.onAccent || "#fff"), fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{m.cheered ? "👏 Cheered" : "👏 Cheer"}</button>
    </div>
  </div>;
}
// Asking other shops: words only, 10 to 300 letters.
function SocialAskComposer({ asName, onClose, onPosted, onToast }) {
  const [text, setText] = useStateH40("");
  const [busy, setBusy] = useStateH40(false);
  const [err, setErr] = useStateH40("");
  const n = [...text.trim()].length;
  const ok = n >= 10 && n <= 300 && !busy;
  const send = () => { if (!ok) return; setBusy(true); setErr(""); socialApi.ask(text.trim()).then((r) => { onPosted(r.post); onToast("Asked. Shops will answer here"); }).catch((e) => setErr((e && e.message) || "Couldn't ask that right now.")).finally(() => setBusy(false)); };
  return <HellooSheet title="Ask shops" onClose={onClose}><div data-testid="social-ask-composer">
    <div style={{ fontSize: 12.5, color: T.inkSoft, fontWeight: 600, lineHeight: 1.45 }}>Other shops see it on their side of Soocial and answer underneath. People's own profiles never see it.{asName ? <> Asking as <b style={{ color: T.ink }}>{asName}</b>.</> : null}</div>
    <textarea data-testid="social-ask-input" value={text} onChange={(e) => setText(e.target.value.slice(0, 300))} rows={4} placeholder="How do you keep deliveries hot in winter without plastic?" aria-label="Your question" style={{ display: "block", width: "100%", boxSizing: "border-box", marginTop: 12, padding: 12, borderRadius: 14, border: `1px solid ${T.line}`, background: HT.cardBg || T.surface, color: T.ink, fontSize: 15, fontFamily: T.fontBody, resize: "none", outline: "none" }} />
    <div style={{ display: "flex", alignItems: "center", marginTop: 8 }}><span style={{ flex: 1, fontSize: 12, color: err ? T.negative : T.inkFaint, fontWeight: 700 }}>{err || `${n}/300`}</span><button type="button" data-testid="social-ask-send" disabled={!ok} onClick={send} className="v2-tap" style={{ height: 40, padding: "0 20px", borderRadius: 999, border: "none", background: ok ? T.gradButton : (T.surfaceAlt || T.surface), color: ok ? (HT.onAccent || "#fff") : T.inkFaint, fontSize: 14, fontWeight: 800, cursor: ok ? "pointer" : "default", fontFamily: T.fontBody }}>{busy ? "Asking…" : "Ask"}</button></div>
  </div></HellooSheet>;
}
// The shop side's Explore, on top of its grid: what shops are talking
// about (rising hashtags), the makers behind shops, and behind the counter.
function SocialShopExplore({ ex, photos, act, onOpen, onTag }) {
  const head = (t) => <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.8, textTransform: "uppercase", color: T.inkFaint, margin: "16px 16px 8px" }}>{t}</div>;
  const talked = ex.talked || [], makers = ex.makers || [], behind = ex.behind || [];
  return <div data-testid="social-shop-explore">
    {talked.length ? <>{head("Talked about this week")}<div style={{ display: "flex", gap: 6, padding: "0 16px", flexWrap: "wrap" }}>{talked.map((t) => <button key={t.tag} type="button" data-testid="social-talked" onClick={() => onTag(t.tag)} className="v2-tap" style={{ display: "inline-flex", alignItems: "center", gap: 5, height: 30, padding: "0 11px", borderRadius: 999, background: HT.cardBg || T.surface, border: `1px solid ${T.line}`, fontSize: 12.5, fontWeight: 800, color: T.ink, cursor: "pointer", fontFamily: T.fontBody }}>#{t.tag}<span style={{ color: "#059669" }}>{t.rise ? `↑ ${t.rise}×` : "↑ new"}</span></button>)}</div></> : null}
    {makers.length ? <>{head("Meet the makers")}<div style={{ display: "flex", gap: 10, overflowX: "auto", padding: "0 16px 2px", scrollbarWidth: "none" }}>{makers.map((m) => <div key={m.accountId} data-testid="social-maker" style={{ flex: "0 0 232px", padding: 12, borderRadius: HELLOO_MEDIA_RADIUS, background: HT.cardBg || T.surface, border: `1px solid ${T.line}`, display: "flex", flexDirection: "column" }}>
      <button type="button" onClick={() => act.profile(m)} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 9, border: "none", background: "none", padding: 0, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><SocialFace card={m} photos={photos} size={42} /><span style={{ minWidth: 0 }}><SocialName card={m} size={13.5} />{m.shopNow && m.shopNow.since ? <span style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.inkSoft }}>Since {m.shopNow.since}</span> : null}</span></button>
      <div style={{ flex: 1, fontSize: 12.5, color: m.story ? T.ink : T.inkFaint, lineHeight: 1.4, marginTop: 8, minHeight: 36, display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{m.story || "New on Soocial"}</div>
      <SocialShopNow now={m.shopNow ? Object.assign({}, m.shopNow, { since: null }) : null} small />
      <div style={{ marginTop: 8 }}><SocialFollowButton card={m} act={act} kind="wide" testid="social-maker-follow" /></div>
    </div>)}</div></> : null}
    {behind.length ? <>{head("Behind the counter")}<div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, padding: "0 16px" }}>{behind.slice(0, 4).map((p) => <div key={p.id} data-testid="social-behind" style={{ aspectRatio: "3 / 4.2" }}><SocialTile post={p} onOpen={onOpen} tall /></div>)}</div></> : null}
  </div>;
}

// ── One post in the feed ────────────────────────────────────────────────
// A boosted post, for someone it is meant for (15 Dec): watched to the end
// in view, the person is paid the boost's one price, once, by Ads & Earn's
// payment from the poster. The clock is the server's; the phone only says
// when the post came into view and when the time is up.
function SocialBoostEarn({ post, act }) {
  const b = post.boost;
  const ref = useRefH40(null);
  const [state, setStateRaw] = useStateH40("ready"); // ready | watching | paid | gone
  const stateRef = useRefH40("ready");
  const setState = (v) => { stateRef.current = v; setStateRaw(v); };
  const [left, setLeft] = useStateH40(b.seconds || 5);
  const timer = useRefH40(null);
  const asking = useRefH40(false);
  useEffectH40(() => {
    const el = ref.current && ref.current.parentElement;
    if (!el || typeof IntersectionObserver === "undefined") return undefined;
    let tick = null;
    const stop = () => { clearInterval(tick); tick = null; clearTimeout(timer.current); timer.current = null; };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && e.intersectionRatio >= 0.6) {
        if (timer.current || asking.current || stateRef.current === "paid" || stateRef.current === "gone") return;
        asking.current = true;
        socialQuietPlace().then((w) => socialApi.boostStart(b.id, w)).then(() => {
          asking.current = false;
          setState("watching");
          const until = Date.now() + (b.seconds || 5) * 1000 + 400;
          setLeft(b.seconds || 5);
          tick = setInterval(() => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))), 250);
          timer.current = setTimeout(() => { stop(); socialApi.boostClaim(b.id).then((r) => { if (r && r.paid) { setState("paid"); act.toast(`${hellooMoneyText(r.amount, r.currency)} added for watching`); } else setState("gone"); }).catch((err) => { setState(err && err.status === 425 ? "ready" : "gone"); }); }, (b.seconds || 5) * 1000 + 400);
        }).catch(() => { asking.current = false; setState("gone"); });
      } else if (timer.current) { stop(); setState("ready"); }
    }, { threshold: [0, 0.6, 1] });
    io.observe(el);
    return () => { io.disconnect(); stop(); };
  }, [b.id]);
  if (state === "gone") return <span ref={ref} style={{ display: "none" }} />;
  const price = hellooMoneyText(b.price, b.currency);
  const share = state === "watching" ? 1 - left / (b.seconds || 5) : state === "paid" ? 1 : 0;
  return <span ref={ref} data-testid="social-boost-earn" data-state={state} style={{ position: "absolute", left: 12, top: 12, display: "inline-flex", alignItems: "center", gap: 7, padding: "6px 11px 6px 7px", borderRadius: 999, background: "rgba(15,23,42,0.72)", color: "#fff", fontSize: 12.5, fontWeight: 800, fontFamily: T.fontBody, pointerEvents: "none", zIndex: 2 }}>
    <span style={{ width: 20, height: 20, borderRadius: "50%", background: `conic-gradient(#22C55E 0 ${Math.round(share * 100)}%, rgba(255,255,255,0.25) ${Math.round(share * 100)}% 100%)`, display: "flex", alignItems: "center", justifyContent: "center" }}><span style={{ width: 13, height: 13, borderRadius: "50%", background: "rgba(15,23,42,0.95)", display: "flex", alignItems: "center", justifyContent: "center" }}>{state === "paid" ? <HlCheck size={9} color="#22C55E" strokeWidth={3.5} /> : null}</span></span>
    {state === "paid" ? `${price} added` : state === "watching" ? `${price} in ${left}s` : `${price} for watching`}
  </span>;
}

// Boosting a post of yours (15 Dec): who should see it (near you, towns or
// cities, states, or the whole country), then how much, with the PIN. The
// price per person is fixed and the same for everyone; the money goes from
// your balance to each person who watches it to the end, and GLOOBAL keeps
// nothing. With a boost already made, this shows how it is going.
function SocialBoost({ post, onClose, onToast }) {
  useHellooBackLayer(true, onClose);
  const [terms, setTerms] = useStateH40(null);
  const [boost, setBoost] = useStateH40(undefined);
  const [step, setStep] = useStateH40("place"); // place | pay
  const [kind, setKind] = useStateH40("near");
  const [km, setKm] = useStateH40(10);
  const [where, setWhere] = useStateH40(null);
  const [whereErr, setWhereErr] = useStateH40("");
  const [cities, setCities] = useStateH40([]);
  const [states, setStates] = useStateH40([]);
  const [q, setQ] = useStateH40("");
  const [found, setFound] = useStateH40([]);
  const [people, setPeople] = useStateH40(null);
  const [budget, setBudget] = useStateH40(0);
  const [other, setOther] = useStateH40("");
  const [days, setDays] = useStateH40(7);
  const [pin, setPin] = useStateH40("");
  const [busy, setBusy] = useStateH40(false);
  const [err, setErr] = useStateH40("");
  useEffectH40(() => { socialApi.boostOf(post.id).then((r) => { setTerms(r.terms || null); setBoost(r.boost && r.boost.status !== "ended" ? r.boost : null); if (r.terms) setBudget((r.terms.packs || [])[1] || r.terms.min); }).catch(() => { setBoost(null); setErr("Couldn't open boosting right now."); }); }, [post.id]);
  const money = (n) => hellooMoneyText(n, terms && terms.currency).replace(/\.00(?=\D|$)/g, "");
  const findMe = () => { setWhereErr(""); socialPlaceNow = { at: 0, where: null }; if (!navigator.geolocation) { setWhereErr("This phone can't share where it is."); return; } navigator.geolocation.getCurrentPosition((p) => setWhere({ lat: p.coords.latitude, lng: p.coords.longitude }), () => setWhereErr("Allow location for Helloo, or pick a town, state or the whole country."), { enableHighAccuracy: false, timeout: 12000, maximumAge: 300000 }); };
  useEffectH40(() => { if (kind === "near" && !where && boost === null) findMe(); }, [kind, boost]);
  const place = { kind, km, where, cities, states };
  const placeReady = kind === "near" ? Boolean(where) : kind === "city" ? cities.length > 0 : kind === "state" ? states.length > 0 : true;
  useEffectH40(() => {
    setPeople(null);
    if (!placeReady || boost !== null) return undefined;
    const t = setTimeout(() => socialApi.boostAudience(place).then((r) => setPeople(r.people)).catch(() => setPeople(null)), 250);
    return () => clearTimeout(t);
  }, [kind, km, where && where.lat, cities.length, states.length, boost]);
  useEffectH40(() => {
    if (kind !== "city" && kind !== "state") return undefined;
    if (kind === "city" && q.trim().length < 2) { setFound([]); return undefined; }
    const t = setTimeout(() => socialApi.boostPlaces(kind, q.trim()).then((r) => setFound(r.places || [])).catch(() => setFound([])), 200);
    return () => clearTimeout(t);
  }, [kind, q]);
  const picked = kind === "city" ? cities : states;
  const setPicked = kind === "city" ? setCities : setStates;
  const spend = other ? Number(other) || 0 : budget;
  const reach = terms && terms.price ? Math.floor(spend / terms.price + 1e-9) : 0;
  const okSpend = terms && spend >= terms.min && spend <= terms.max && spend / days + 1e-9 >= terms.price;
  const label = kind === "near" ? `within ${km} km of you` : kind === "country" ? `everyone in ${socialCountryName(terms && terms.country)}` : `in ${picked.map((p) => p.name).join(", ")}`;
  const make = () => {
    if (!okSpend || pin.length < 4 || busy) return;
    setBusy(true); setErr("");
    const body = { post: post.id, kind, budget: spend, days, pin };
    if (kind === "near") Object.assign(body, { km, lat: where.lat, lng: where.lng });
    if (kind === "city") body.cities = cities.map((c) => c.id);
    if (kind === "state") body.states = states.map((c) => c.id);
    socialApi.boost(body).then((r) => { setPin(""); setBusy(false); setBoost(r.boost); onToast("Boost is on · people in reach start seeing it"); }).catch((e) => { setPin(""); setBusy(false); setErr((e && e.message) || "Couldn't start the boost."); });
  };
  const change = (action) => { setBusy(true); socialApi.boostChange(boost.id, action).then((r) => { setBusy(false); if (r.boost.status === "ended") { onToast("Boost ended · nothing more will be spent"); setBoost(r.boost); } else setBoost(r.boost); }).catch((e) => { setBusy(false); onToast((e && e.message) || "Couldn't change it."); }); };
  const chip = (on, text, onClick, testid) => <button key={text} type="button" onClick={onClick} data-testid={testid} aria-pressed={on} className="v2-tap" style={{ height: 38, padding: "0 14px", borderRadius: 999, border: "none", background: on ? T.accent : (HT.cardBg || T.surface), boxShadow: on ? "none" : `inset 0 0 0 1.5px ${T.line}`, color: on ? (HT.onAccent || "#fff") : T.ink, fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{text}</button>;
  const lbl = (t) => <div style={{ fontSize: 11.5, fontWeight: 800, color: T.inkSoft, letterSpacing: 0.5, textTransform: "uppercase", margin: "6px 2px 0" }}>{t}</div>;
  const card = { background: HT.cardBg || T.surface, borderRadius: 18, boxShadow: HT.cardShadow ?? T.shadowCard };
  const title = boost ? "Your boost" : step === "pay" ? "Pay the people who see it" : "Who should see it?";
  const head = <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "calc(12px + env(safe-area-inset-top, 0px)) 12px 8px" }}>
    <button type="button" onClick={() => (step === "pay" && !boost ? setStep("place") : onClose())} aria-label="Back" className="v2-tap" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlBack size={22} color={T.ink} /></button>
    <span style={{ flex: 1, minWidth: 0, fontSize: 19, fontWeight: 900, fontFamily: T.fontDisplay, color: T.ink }}>{title}</span>
    {boost ? <span data-testid="social-boost-status" style={{ fontSize: 12, fontWeight: 800, padding: "5px 10px", borderRadius: 999, background: boost.status === "active" ? HT.freeSoft : boost.status === "paused" ? "#FEF3C7" : T.surfaceAlt, color: boost.status === "active" ? HT.free : boost.status === "paused" ? "#B45309" : T.inkSoft }}>{boost.status === "active" ? "● Running" : boost.status === "paused" ? "Paused" : "Ended"}</span> : boost === null && terms && terms.available ? <span style={{ fontSize: 12, fontWeight: 800, color: T.inkSoft, paddingRight: 6 }}>{step === "pay" ? "2 of 2" : "1 of 2"}</span> : null}
  </div>;
  let body;
  if (boost === undefined) body = <div style={{ padding: 40, textAlign: "center", color: T.inkSoft, fontSize: 14 }}>{err || "Opening…"}</div>;
  else if (boost) {
    const daysLeft = boost.endsAt ? Math.max(0, Math.ceil((new Date(boost.endsAt) - Date.now()) / 864e5)) : 0;
    const top = Math.max(1, ...(boost.towns || []).map((t) => t.people));
    body = <div data-testid="social-boost-stats" style={{ padding: "4px 16px 16px", display: "flex", flexDirection: "column", gap: 12, flex: 1, overflowY: "auto" }}>
      <div style={Object.assign({ padding: 14, display: "flex", flexDirection: "column", gap: 10 }, card)}>
        <div style={{ display: "flex" }}>{[[socialCount(boost.people), "watched"], [socialCount(boost.follows), "new followers"], [boost.status === "ended" ? "—" : `${daysLeft} ${daysLeft === 1 ? "day" : "days"}`, "left"]].map(([n, l]) => <div key={l} style={{ flex: 1, textAlign: "center" }}><div style={{ fontSize: 21, fontWeight: 900, fontFamily: T.fontDisplay, color: T.ink }}>{n}</div><div style={{ fontSize: 11.5, fontWeight: 700, color: T.inkSoft }}>{l}</div></div>)}</div>
        <div style={{ height: 8, borderRadius: 4, background: T.line, overflow: "hidden" }}><div style={{ height: "100%", width: `${Math.min(100, (boost.spent / Math.max(0.01, boost.budget)) * 100)}%`, background: T.gradButton }} /></div>
        <div style={{ fontSize: 12.5, color: T.inkSoft, fontWeight: 600 }}>{money(boost.spent)} paid to {socialCount(boost.people)} {boost.people === 1 ? "person" : "people"} · {money(boost.left)} left of {money(boost.budget)} · {boost.label}</div>
      </div>
      <div data-testid="social-boost-bought" style={Object.assign({ padding: "12px 14px", display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 12, rowGap: 6 }, card)}><span style={{ width: 40, height: 40, borderRadius: 12, flexShrink: 0, background: boost.buyers ? HT.freeSoft : T.line, display: "flex", alignItems: "center", justifyContent: "center" }}><HlRupee size={18} color={boost.buyers ? HT.free : T.inkFaint} /></span><span style={{ flex: "1 1 150px", minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 800, color: T.ink }}>{boost.buyers ? `${socialCount(boost.buyers)} ${boost.buyers === 1 ? "person" : "people"} paid you after` : "Nobody has paid you after yet"}</span><span style={{ display: "block", fontSize: 11.5, color: T.inkSoft, marginTop: 2, lineHeight: 1.4 }}>Payments on GLOOBAL from people who watched, within 7 days of watching</span></span>{boost.buyers ? <span style={{ marginLeft: "auto", fontSize: 16, fontWeight: 900, color: HT.free, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{money(boost.bought)}</span> : null}</div>
      {(boost.towns || []).length ? <>{lbl("Where they were")}<div style={Object.assign({ padding: "4px 0" }, card)}>{boost.towns.map((t) => <div key={t.town} data-testid="social-boost-town" style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 14px", fontSize: 13.5, fontWeight: 700, color: T.ink }}><span style={{ width: 96, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.town}</span><span style={{ flex: 1, height: 6, borderRadius: 3, background: T.line, overflow: "hidden" }}><span style={{ display: "block", height: "100%", width: `${(t.people / top) * 100}%`, background: T.accent }} /></span><span>{socialCount(t.people)}</span></div>)}</div><div style={{ fontSize: 12, color: T.inkFaint, margin: "0 4px", lineHeight: 1.45 }}>Places are counted, never people: no one's location is shown to you.</div></> : <div style={{ fontSize: 13, color: T.inkSoft, lineHeight: 1.5, margin: "0 4px" }}>Nobody has watched it yet. Each person who watches it to the end is paid {money(boost.price)} from your balance.</div>}
      <div style={{ flex: 1 }} />
      {boost.status !== "ended" ? <div style={{ display: "flex", gap: 10 }}>
        <button type="button" disabled={busy} onClick={() => change(boost.status === "paused" ? "resume" : "pause")} data-testid="social-boost-pause" className="v2-tap" style={Object.assign({ flex: 1, height: 48, border: "none", fontSize: 15, fontWeight: 800, color: T.accent, cursor: "pointer", fontFamily: T.fontBody }, card)}>{boost.status === "paused" ? "Start again" : "Pause"}</button>
        <button type="button" disabled={busy} onClick={() => change("end")} data-testid="social-boost-end" className="v2-tap" style={Object.assign({ flex: 1, height: 48, border: "none", fontSize: 15, fontWeight: 800, color: T.negative, cursor: "pointer", fontFamily: T.fontBody }, card)}>End boost</button>
      </div> : <HellooPrimary onClick={() => { setBoost(null); setStep("place"); }}>Boost it again</HellooPrimary>}
    </div>;
  } else if (!terms || !terms.available) body = <div style={{ padding: 30, textAlign: "center", color: T.inkSoft, fontSize: 14, lineHeight: 1.5 }}>{err || "Boosting isn't open in your country yet."}</div>;
  else if (step === "place") {
    body = <><div data-testid="social-boost-place" style={{ padding: "4px 16px", display: "flex", flexDirection: "column", gap: 12, flex: 1, overflowY: "auto" }}>
      <div role="tablist" aria-label="Who should see it" style={{ display: "flex", gap: 3, padding: 3, borderRadius: 999, background: T.surfaceAlt }}>{[["near", "Near me"], ["city", "City"], ["state", "State"], ["country", "Country"]].map(([k, t]) => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setQ(""); setFound([]); }} data-testid={`social-boost-kind-${k}`} className="v2-tap" style={{ flex: 1, height: 36, borderRadius: 999, border: "none", background: kind === k ? (HT.cardBg || T.surface) : "transparent", boxShadow: kind === k ? T.shadowCard : "none", color: kind === k ? T.accent : T.inkSoft, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{t}</button>)}</div>
      {kind === "near" ? <>
        <div style={{ height: 170, borderRadius: 18, position: "relative", overflow: "hidden", background: "repeating-linear-gradient(35deg,rgba(148,163,184,0.18) 0 2px,transparent 2px 34px),repeating-linear-gradient(-55deg,rgba(148,163,184,0.14) 0 3px,transparent 3px 46px)," + T.surfaceAlt }}>
          <span style={{ position: "absolute", left: "50%", top: "50%", width: 40 + km * 2.4, height: 40 + km * 2.4, transform: "translate(-50%,-50%)", borderRadius: "50%", background: "rgba(37,99,235,0.14)", border: "2px solid rgba(37,99,235,0.55)", transition: "width 0.2s, height 0.2s" }} />
          <span style={{ position: "absolute", left: "50%", top: "50%", width: 14, height: 14, transform: "translate(-50%,-50%)", borderRadius: "50%", background: "#2563EB", border: "3px solid #fff", boxShadow: "0 1px 4px rgba(0,0,0,0.3)" }} />
          <span style={{ position: "absolute", left: 10, bottom: 10, display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 999, background: HT.cardBg || T.surface, fontSize: 12, fontWeight: 800, color: T.ink }}><HlPin size={13} color={T.accent} />{where ? "Around where you are" : whereErr ? "Location is off" : "Finding where you are…"}</span>
        </div>
        {whereErr ? <div style={{ fontSize: 12.5, color: T.negative, fontWeight: 700, lineHeight: 1.4 }}>{whereErr} <button type="button" onClick={findMe} style={{ border: "none", background: "none", color: T.accent, fontWeight: 800, cursor: "pointer", padding: 0, fontFamily: T.fontBody }}>Try again</button></div> : null}
        {lbl("How far")}<div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{(terms.km || [2, 5, 10, 25, 50]).map((k) => chip(km === k, `${k} km`, () => setKm(k), `social-boost-km-${k}`))}</div>
      </> : kind === "country" ? <div style={Object.assign({ padding: 16, display: "flex", alignItems: "center", gap: 12 }, card)}><span style={{ fontSize: 30 }}>{socialCountryFlag(terms.country)}</span><span><b style={{ fontSize: 15, color: T.ink }}>Everyone in {socialCountryName(terms.country)}</b><span style={{ display: "block", fontSize: 12.5, color: T.inkSoft, marginTop: 2 }}>No location needed</span></span></div> : <>
        <label style={{ height: 46, borderRadius: 14, background: HT.cardBg || T.surface, display: "flex", alignItems: "center", gap: 9, padding: "0 14px", boxShadow: `inset 0 0 0 1.5px ${T.accent}` }}><HlSearch size={17} color={T.inkSoft} /><input value={q} onChange={(e) => setQ(e.target.value.slice(0, 40))} placeholder={kind === "city" ? "Search a town or city" : "Search a state"} data-testid="social-boost-search" style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 15, fontWeight: 700, color: T.ink, fontFamily: T.fontBody }} /></label>
        {found.length ? <div style={card}>{found.slice(0, 6).map((f, i) => { const on = picked.some((x) => x.id === f.id); return <button key={f.id} type="button" onClick={() => setPicked((list) => (on ? list.filter((x) => x.id !== f.id) : list.length >= 10 ? list : [...list, f]))} data-testid="social-boost-found" className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", border: "none", borderTop: i ? `1px solid ${T.line}` : "none", background: "none", cursor: "pointer", fontFamily: T.fontBody, textAlign: "left" }}><span style={{ width: 22, height: 22, borderRadius: "50%", flexShrink: 0, background: on ? T.accent : "transparent", boxShadow: on ? "none" : `inset 0 0 0 2px ${T.line}`, display: "flex", alignItems: "center", justifyContent: "center" }}>{on ? <HlCheck size={13} color="#fff" strokeWidth={3} /> : null}</span><span style={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 700, color: T.ink }}>{f.name}{f.state ? <span style={{ fontWeight: 600, color: T.inkSoft, fontSize: 12.5 }}> · {f.state}</span> : null}</span></button>; })}</div> : kind === "city" && q.trim().length >= 2 ? <div style={{ fontSize: 12.5, color: T.inkSoft, margin: "0 4px" }}>No town by that name.</div> : null}
        {picked.length ? <>{lbl("Picked")}<div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{picked.map((p) => chip(true, `${p.name} ✕`, () => setPicked((list) => list.filter((x) => x.id !== p.id)), "social-boost-picked"))}</div></> : null}
      </>}
      {placeReady ? <div data-testid="social-boost-reach" style={Object.assign({ padding: 14, display: "flex", alignItems: "center", gap: 12 }, card)}><span style={{ width: 42, height: 42, borderRadius: "50%", background: T.accentSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><HlUsers size={20} color={T.accent} /></span><span><span style={{ fontSize: 23, fontWeight: 900, fontFamily: T.fontDisplay, color: T.ink }}>{people === null ? "…" : socialCount(people)}</span> <span style={{ fontWeight: 800, color: T.ink }}>{people === 1 ? "person" : "people"}</span><span style={{ display: "block", fontSize: 12.5, color: T.inkSoft, fontWeight: 600 }}>on GLOOBAL {label}{kind !== "country" ? " lately" : ""}</span></span></div> : null}
    </div><div style={{ padding: "10px 16px calc(16px + env(safe-area-inset-bottom, 0px))" }}><span data-testid="social-boost-next" style={{ display: "flex" }}><HellooPrimary disabled={!placeReady} onClick={() => setStep("pay")}>Next</HellooPrimary></span></div></>;
  } else {
    body = <><div data-testid="social-boost-pay" style={{ padding: "4px 16px", display: "flex", flexDirection: "column", gap: 12, flex: 1, overflowY: "auto" }}>
      <div style={Object.assign({ padding: 14, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }, card)}><span><b style={{ fontSize: 14, color: T.ink }}>Each person gets</b><span style={{ display: "block", fontSize: 12, color: T.inkSoft, fontWeight: 600 }}>for watching it to the end · the same for everyone</span></span><span data-testid="social-boost-price" style={{ fontSize: 20, whiteSpace: "nowrap", flexShrink: 0, fontWeight: 900, fontFamily: T.fontDisplay, color: T.ink }}>{money(terms.price)}</span></div>
      {lbl("Spend up to")}<div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{(terms.packs || []).map((n) => chip(!other && budget === n, money(n), () => { setOther(""); setBudget(n); }, `social-boost-pack-${n}`))}<input value={other} onChange={(e) => setOther(e.target.value.replace(/[^\d.]/g, "").slice(0, 8))} inputMode="decimal" placeholder="Other" aria-label="Other amount" data-testid="social-boost-other" style={{ width: 96, height: 38, borderRadius: 999, border: "none", boxShadow: `inset 0 0 0 1.5px ${other ? T.accent : T.line}`, background: HT.cardBg || T.surface, padding: "0 14px", fontSize: 13.5, fontWeight: 800, color: T.ink, outline: "none", fontFamily: T.fontBody }} /></div>
      {lbl("For")}<div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{(terms.days || [1, 3, 7, 14]).map((d) => chip(days === d, `${d} ${d === 1 ? "day" : "days"}`, () => setDays(d), `social-boost-days-${d}`))}</div>
      <div data-testid="social-boost-summary" style={Object.assign({ padding: 14 }, card)}><div style={{ fontSize: 15, fontWeight: 800, color: okSpend ? T.ink : T.negative }}>{okSpend ? `Up to ${socialCount(reach)} people · ${days} ${days === 1 ? "day" : "days"}` : spend < terms.min ? `The smallest boost is ${money(terms.min)}` : "Spend more, or pick fewer days"}</div><div style={{ fontSize: 12.5, color: T.inkSoft, fontWeight: 600, marginTop: 2 }}>{label} · {money(terms.price)} each · stops at {money(spend)}</div></div>
      <div style={{ display: "flex", gap: 9, padding: "12px 14px", borderRadius: 14, background: HT.freeSoft, color: HT.free, fontSize: 12.5, fontWeight: 700, lineHeight: 1.45 }}><HlShield size={16} color={HT.free} style={{ flexShrink: 0, marginTop: 1 }} /><span>The money stays in your balance. Each person who watches it is paid straight from it. GLOOBAL keeps nothing. Pause or end any time.</span></div>
      <GloobalPinField testid="social-boost-pin" value={pin} onChange={(v) => { setPin(v); setErr(""); }} title="Approve your boost" note="Enter your GLOOBAL PIN" />
      {err ? <div role="alert" style={{ fontSize: 13, fontWeight: 700, color: T.negative }}>{err}</div> : null}
    </div><div style={{ padding: "10px 16px calc(16px + env(safe-area-inset-bottom, 0px))" }}><span data-testid="social-boost-go" style={{ display: "flex" }}><HellooPrimary disabled={!okSpend || pin.length < 4 || busy} onClick={make}>{busy ? "Starting…" : "Approve with PIN"}</HellooPrimary></span></div></>;
  }
  return <div data-testid="social-boost" style={{ position: "absolute", inset: 0, zIndex: 75, background: HT.screenBg || T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody }}><style>{"[data-testid=helloo-bottom-bar]{display:none !important}"}</style>{head}{body}</div>;
}
function socialCountryName(iso) { try { return new Intl.DisplayNames(["en"], { type: "region" }).of(String(iso || "IN")) || iso; } catch (e) { return iso || "your country"; } }
function socialCountryFlag(iso) { const c = String(iso || "").toUpperCase(); return /^[A-Z]{2}$/.test(c) ? String.fromCodePoint(...[...c].map((ch) => 127397 + ch.charCodeAt(0))) : ""; }

function SocialPostCard({ post, photos, act, muted, onMuted }) {
  const [at, setAt] = useStateH40(0);
  const [burst, setBurst] = useStateH40(false);
  const lastTap = useRefH40(0);
  const media = post.media || [];
  const video = media[0] && media[0].kind === "video";
  const tag = (post.tags || [])[0];
  const onTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 320) { if (!post.liked) act.like(post, true); setBurst(true); setTimeout(() => setBurst(false), 650); }
    lastTap.current = now;
  };
  const a = post.author;
  return <div data-testid="social-post" style={{ paddingBottom: 18 }}>
    {post.repostedBy ? <button data-testid="social-reposted-by" onClick={() => act.profile(post.repostedBy)} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 6, border: "none", background: "none", padding: "2px 16px 6px", cursor: "pointer", color: T.inkSoft, fontSize: 12.5, fontWeight: 800, fontFamily: T.fontBody, maxWidth: "100%" }}><SxRepost size={15} color={T.inkSoft} /><span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{post.repostedBy.handle || post.repostedBy.name} reposted</span></button> : null}
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 16px 10px" }}>
      <button onClick={() => act.profile(a)} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 10, flex: 1, minWidth: 0, border: "none", background: "none", padding: 0, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><SocialFace card={a} photos={photos} size={38} /><span style={{ flex: 1, minWidth: 0 }}><SocialName card={a} /><span style={{ display: "block", fontSize: 11.5, color: T.inkFaint, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{post.boost && !post.mine ? <span data-testid="social-boosted" style={{ display: "inline-flex", alignItems: "center", gap: 4, marginRight: 6, padding: "1px 7px", borderRadius: 999, background: "#FFEDD5", color: "#C2410C", fontWeight: 800 }}><SxBoost size={11} color="#C2410C" />Boosted{post.boost.label ? ` · ${post.boost.label}` : ""}</span> : null}{post.suggested && !post.boost ? "Suggested · " : ""}{hellooWhen(post.at)}</span></span></button>
      {!post.mine && !act.isFollowing(a) ? <SocialFollowButton card={a} act={act} kind="link" /> : null}
      <button onClick={() => act.more(post)} aria-label="More" className="v2-tap" style={{ border: "none", background: "none", padding: 4, cursor: "pointer" }}><SxMore size={20} color={T.inkSoft} /></button>
    </div>
    {/* (10 Dec) What they wrote comes first, under their name and above the
        picture; the name is shown once, at the top. */}
    {socialCaptionShown(post.caption) ? <div data-testid="social-post-caption" style={{ padding: "0 16px 10px", fontSize: 14.5, color: T.ink, lineHeight: 1.45, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><SocialCaption text={post.caption} onTag={act.tag} mentions={post.mentions} onMention={act.profile} /></div> : null}
    {/* (10 Dec) Smooth corners, set in from the edges: pictures a rounded
        square, reels and videos a rounded upright rectangle. */}
    <div data-testid="social-post-media" onClick={onTap} style={{ position: "relative", width: "calc(100% - 24px)", margin: "0 12px", aspectRatio: video ? "4 / 5" : "1 / 1", background: T.surfaceAlt, overflow: "hidden", borderRadius: HELLOO_MEDIA_RADIUS, isolation: "isolate" }}>
      {video && post.pay && post.pay.mode && post.pay.mode !== "free" && !post.mine ? <button type="button" data-testid="social-priced-tile" onClick={(e) => { e.stopPropagation(); act.open(post); }} className="v2-tap" style={{ position: "absolute", inset: 0, border: "none", padding: 0, cursor: "pointer", background: "radial-gradient(120% 80% at 50% 0%, #1f2a44 0%, #05070d 75%)", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, color: "#fff", fontFamily: T.fontBody }}><span style={{ width: 64, height: 64, borderRadius: "50%", background: "rgba(255,255,255,0.12)", display: "flex", alignItems: "center", justifyContent: "center" }}><SxPlay size={28} color="#fff" fill="#fff" style={{ marginLeft: 3 }} /></span><SocialPriceChip pay={post.pay} dark /><span style={{ fontSize: 12.5, color: "rgba(255,255,255,0.7)" }}>{post.duration ? `${socialLong(post.duration)} · ` : ""}{post.pay.mode === "second" ? "pay only for what you watch" : socialAccessText(post.pay.accessHours)}</span></button>
        : video ? <SocialVideo src={socialMediaSrc(media[0])} fill muted={muted} onMuted={onMuted} /> : <div onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))} style={{ display: "flex", width: "100%", height: "100%", overflowX: media.length > 1 ? "auto" : "hidden", scrollSnapType: "x mandatory", scrollbarWidth: "none" }}>{media.map((m) => <img key={m.id} src={socialMediaSrc(m)} alt="" loading="lazy" style={{ flex: "0 0 100%", width: "100%", height: "100%", objectFit: "cover", scrollSnapAlign: "start", display: "block" }} />)}</div>}
      {post.boost && !post.mine ? <SocialBoostEarn post={post} act={act} /> : null}
      {media.length > 1 ? <span style={{ position: "absolute", right: 14, top: 14, fontSize: 11.5, fontWeight: 800, color: "#fff", background: "rgba(0,0,0,0.35)", borderRadius: 999, padding: "4px 9px" }}>{at + 1} / {media.length}</span> : null}
      {tag ? <span style={{ position: "absolute", left: 14, right: video ? 56 : 14, bottom: 14 }}><SocialTagCard tag={tag} onShopItem={act.shopItem} /></span> : null}
      {!tag && a && a.side === "shop" && !post.mine && act.shop ? <button type="button" data-testid="social-post-shop" onClick={(e) => { e.stopPropagation(); act.shop(a); }} className="v2-tap" style={{ position: "absolute", left: 14, bottom: 14, display: "inline-flex", alignItems: "center", gap: 7, height: 38, padding: "0 15px 0 12px", border: "none", borderRadius: 999, background: "rgba(255,255,255,0.94)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", boxShadow: "0 10px 26px -14px rgba(0,0,0,0.5)", color: T.ink, fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}><WxBag size={16} color={T.accent} />Shop</button> : null}
      {burst ? <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}><SxHeart size={96} color="#fff" fill="#fff" style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.35))" }} /></span> : null}
      {post.clipOf && act.fullFilm ? <span style={{ position: "absolute", left: 10, bottom: 0, right: 10, zIndex: 2 }} onClick={(e) => e.stopPropagation()}><HellooFullFilmButton post={post} onOpen={act.fullFilm} testid="social-post-fullfilm" /></span> : null}
    </div>
    {(() => {
      // One row, one size: every action is a 24px line icon in a 34px-high
      // cell, its count (when there is one) beside it in the same type.
      // Like · Comment · Repost · Share on the left; Views · Save on the
      // right, the bookmark always last. Paying is the CEL button on the
      // item card, shown while the post is selling. No words, so it fits a small
      // phone with every count showing.
      // (9 Dec) Big numbers: when the counts together run long (25B,
      // 999T+…) the counts get a little smaller and closer, and if even
      // that does not fit, Views and Save move down a line on the right
      // instead of being pushed off the screen.
      // (10 Dec) The row now sits in its own rounded box, a little narrower,
      // so it turns compact a little sooner.
      const long = [post.likes, post.comments, post.mine ? 0 : post.reposts, post.views].reduce((t, v) => t + (v ? socialCount(v).length : 0), 0) > 9;
      const ic = long ? 19 : 21;
      const cell = { height: 34, minWidth: 24, border: "none", background: "none", padding: 0, margin: 0, display: "inline-flex", alignItems: "center", gap: long ? 3 : 4, fontSize: long ? 12 : 12.5, fontWeight: 800, lineHeight: 1, fontFamily: T.fontBody, fontVariantNumeric: "tabular-nums", color: T.ink, flexShrink: 0 };
      // Each count's box trimmed to its digits' height, so it centres on the
      // icon exactly (before, the font's extra space below set it ~1.5px high).
      const digits = { textBoxTrim: "trim-both", textBoxEdge: "cap alphabetic" };
      const n = (v) => (v ? <span style={digits}>{socialCount(v)}</span> : null);
      return <div data-testid="social-actions" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: long ? 5 : "clamp(4px, calc((100vw - 320px) / 6.5), 12px)", rowGap: 0, margin: "10px 12px 4px", padding: "4px 14px", borderRadius: 22, background: HT.cardBg || T.surface, border: `1px solid ${T.line}`, boxShadow: "0 2px 10px rgba(23,19,43,0.06)" }}>
        <button onClick={() => act.like(post, !post.liked)} data-testid="social-like" aria-label={post.liked ? "Unlike" : "Like"} aria-pressed={post.liked} className="v2-tap" style={Object.assign({}, cell, { cursor: "pointer" })}><SxHeart size={ic} strokeWidth={1.9} color={post.liked ? "#E11D48" : T.ink} fill={post.liked ? "#E11D48" : "none"} />{n(post.likes)}</button>
        <button onClick={() => act.comments(post)} aria-label="Comments" className="v2-tap" style={Object.assign({}, cell, { cursor: "pointer" })}><SxComment size={ic} strokeWidth={1.9} color={T.ink} />{n(post.comments)}</button>
        {!post.mine ? <button onClick={() => act.repost(post, !post.reposted)} data-testid="social-repost" aria-label={post.reposted ? "Take back your repost" : "Repost to your followers"} aria-pressed={Boolean(post.reposted)} className="v2-tap" style={Object.assign({}, cell, { cursor: "pointer", color: post.reposted ? "#16A34A" : T.ink })}><SxRepost size={ic} strokeWidth={post.reposted ? 2.4 : 1.9} color={post.reposted ? "#16A34A" : T.ink} />{n(post.reposts)}</button> : null}
        <button onClick={() => act.share(post)} aria-label="Share" className="v2-tap" style={Object.assign({}, cell, { cursor: "pointer" })}><HlSend size={ic} strokeWidth={1.9} color={T.ink} /></button>
        <span style={{ marginLeft: "auto", display: "inline-flex", alignItems: "center", columnGap: long ? 5 : "clamp(4px, calc((100vw - 300px) / 6.5), 14px)" }}>
        <span data-testid="social-views" title="Different people who saw this" aria-label={`${post.views || 0} ${(post.views || 0) === 1 ? "person" : "people"} saw this`} style={Object.assign({}, cell, { color: T.inkSoft })}><SxViews size={ic} strokeWidth={1.9} color={T.inkSoft} /><span style={digits}>{socialCount(post.views || 0)}</span></span>
        <button onClick={() => act.save(post, !post.saved)} data-testid="social-save" aria-label={post.saved ? "Remove from saved" : "Save"} aria-pressed={Boolean(post.saved)} className="v2-tap" style={Object.assign({}, cell, { cursor: "pointer" })}><SxSave size={ic} strokeWidth={1.9} color={T.ink} fill={post.saved ? T.ink : "none"} /></button>
        </span>
      </div>;
    })()}
    <div style={{ padding: "0 16px", fontSize: 13.5, color: T.ink, lineHeight: 1.45 }}>
      <span style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>{post.likes > 0 ? <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontSize: 11.5, fontWeight: 800, color: HT.free, background: HT.freeSoft, borderRadius: 999, padding: "2px 8px" }}><HlShield size={11} color={HT.free} />all real people</span> : null}</span>
    </div>
  </div>;
}

// ── The whole Social tab ────────────────────────────────────────────────
// The heart: what happened to you on Social — likes and comments on your
// posts, and people who started following you (with Follow back). Newest
// first; what came since you last looked is under "New".
function SocialActivity({ photos, onBack, onProfile, act, onSeen, onMine }) {
  const [data, setData] = useStateH40(null);
  const [err, setErr] = useStateH40("");
  const [back, setBack] = useStateH40({});
  useEffectH40(() => {
    let live = true;
    socialApi.activity().then((r) => { if (!live) return; setData(r.items || []); socialApi.activitySeen().then(() => onSeen && onSeen()).catch(() => {}); }).catch((e) => live && setErr((e && e.message) || "Couldn't load your activity."));
    return () => { live = false; };
  }, []);
  const line = (it) => it.type === "mention" ? <>mentioned you{it.text ? <>: <span style={{ color: T.ink }}>“{it.text.length > 70 ? `${it.text.slice(0, 70)}…` : it.text}”</span></> : ""}</> : it.type === "like" ? (it.post && it.post.story ? "liked your status" : "liked your post") : it.type === "comment" ? <>{it.post && it.post.story ? "replied to your status" : "commented"}: <span style={{ color: T.ink }}>“{it.text.length > 70 ? `${it.text.slice(0, 70)}…` : it.text}”</span></> : "started following you";
  const row = (it, i) => {
    const followed = it.type === "follow" && (back[it.who.accountId] ?? it.followingBack);
    return <div key={i} data-testid="social-activity-row" style={{ display: "flex", alignItems: "center", gap: 11, padding: "10px 16px", background: it.fresh ? (T.accentSoft ? `${T.accentSoft}` : "transparent") : "transparent" }}>
      <button onClick={() => onProfile(it.who)} aria-label="Profile" style={{ border: "none", background: "none", padding: 0, cursor: "pointer", flexShrink: 0, display: "flex" }}><SocialFace card={it.who} photos={photos} size={44} /></button>
      <button onClick={() => onProfile(it.who)} style={{ flex: 1, minWidth: 0, border: "none", background: "none", padding: 0, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody, fontSize: 13.5, color: T.inkSoft, lineHeight: 1.4 }}>
        <b style={{ color: T.ink, fontWeight: 800 }}>{it.who.handle || it.who.name}</b> <HellooBadge tier={it.who.badge || 1} size={12.5} /> {line(it)} <span style={{ color: T.inkFaint, whiteSpace: "nowrap" }}>· {socialAgo(it.at)}</span>
      </button>
      {it.type === "follow"
        ? <SocialFollowButton card={Object.assign({ followsMe: true }, it.who, it.who.following === undefined ? { following: Boolean(it.followingBack) } : {})} act={act} testid="social-activity-follow" />
        : it.post && it.post.media ? <span style={{ width: 44, height: 44, borderRadius: 8, overflow: "hidden", background: T.surfaceSunk, flexShrink: 0 }}>{it.post.media.kind === "photo" ? <img src={socialMediaSrc(it.post.media)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <span style={{ display: "flex", width: "100%", height: "100%", alignItems: "center", justifyContent: "center", color: T.inkFaint }}><SxReels size={18} /></span>}</span> : null}
    </div>;
  };
  const fresh = (data || []).filter((x) => x.fresh); const earlier = (data || []).filter((x) => !x.fresh);
  const label = (t) => <div style={{ fontSize: 13, fontWeight: 800, color: T.ink, padding: "14px 16px 4px" }}>{t}</div>;
  return <div data-testid="social-activity" style={{ position: "absolute", inset: 0, zIndex: 30, background: HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg, display: "flex", flexDirection: "column" }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "calc(10px + env(safe-area-inset-top, 0px)) 14px 8px", flexShrink: 0 }}><NavBackButton onClick={onBack} /><div style={{ fontSize: 20, fontWeight: 800, fontFamily: T.fontDisplay, color: T.ink }}>Activity</div></div>
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: 40 }}>
      {onMine ? <button type="button" data-testid="social-activity-mine" onClick={onMine} className="v2-tap" style={{ width: "calc(100% - 28px)", margin: "4px 14px 6px", display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 18, border: "none", background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><span style={{ width: 40, height: 40, borderRadius: 12, background: T.accentSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><SxMine size={20} color={T.accent} /></span><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14.5, color: T.ink }}>My activity</b><span style={{ display: "block", fontSize: 12.5, color: T.inkSoft, marginTop: 2 }}>Your likes, comments, reposts, saved and mentions</span></span><HlChevron size={18} color={T.inkFaint} /></button> : null}
      {err ? <SocialNote title="Couldn't load" text={err} /> : data === null ? <SocialNote title="Loading…" /> : !data.length ? <SocialNote title="Nothing yet" text="When people like or comment on your posts, or follow you, it shows here." /> : <>
        {fresh.length ? <>{label("New")}{fresh.map(row)}</> : null}
        {earlier.length ? <>{label(fresh.length ? "Earlier" : "Recent")}{earlier.map(row)}</> : null}
      </>}
    </div>
  </div>;
}

// A small on/off switch.
function SocialSwitch({ on, busy, onChange, label, testid }) {
  return <button type="button" role="switch" aria-checked={on} aria-label={label} data-testid={testid} disabled={busy} onClick={(e) => { e.stopPropagation(); onChange(!on); }} className="v2-tap" style={{ position: "relative", width: 50, height: 30, borderRadius: 15, border: "none", padding: 0, flexShrink: 0, cursor: busy ? "default" : "pointer", background: on ? (T.positive || "#16A34A") : (T.line || "#D6D3E0"), transition: "background 0.2s ease", opacity: busy ? 0.6 : 1 }}>
    <span style={{ position: "absolute", top: 3, left: on ? 23 : 3, width: 24, height: 24, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.25)", transition: "left 0.2s ease" }} />
  </button>;
}

// Your social profiles: yourself, and each shop — a card in the middle,
// like "Connect as" in chats. Tap a face to open that profile and post
// as it; the switch turns it on or off. Each
// one is off until you turn it on; only an "on" one can post, follow, like
// and comment.
function SocialProfilesSheet({ me, list, face, photos, accounts, onUse, onSet, onOpen, onClose }) {
  useHellooBackLayer(true, onClose);
  const [ask, setAsk] = useStateH40(null); // { f, on }
  const [busy, setBusy] = useStateH40("");
  const nameOf = (f) => (f.kind === "shop" ? (f.handle || f.name) : (f.name || me.name));
  const go = async () => {
    const { f, on } = ask; setBusy(f.as);
    try { await onSet(f, on); setAsk(null); } catch (e) { /* toasted by onSet */ }
    setBusy("");
  };
  const onCount = list.filter((f) => accounts && accounts[f.as] && accounts[f.as].on).length;
  const faceOf = (f, size) => (f.kind === "shop" ? <SocialFace card={{ accountId: f.accountId, gloobalId: f.gloobalId, name: f.name, handle: f.handle, side: "shop" }} photos={photos} size={size} /> : <HellooMeAvatar me={me} size={size} />);
  const card = HT.cardBg || T.surface;
  const many = list.length > 3;
  return <div data-testid="social-profiles-layer" onClick={onClose} style={{ position: "fixed", inset: 0, zIndex: 80, background: "rgba(15,23,42,0.42)", backdropFilter: "blur(6px)", WebkitBackdropFilter: "blur(6px)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16, boxSizing: "border-box", fontFamily: T.fontBody }}>
    <div role="dialog" aria-modal="true" aria-label="Your social profiles" data-testid="social-profile-card" onClick={(e) => e.stopPropagation()} style={{ position: "relative", width: "100%", maxWidth: 380, maxHeight: "100%", overflowY: "auto", boxSizing: "border-box", borderRadius: 28, background: card, boxShadow: "0 24px 60px rgba(15,23,42,0.28)", padding: "22px 12px 16px" }}>
      <button type="button" onClick={onClose} aria-label="Close" className="v2-tap" style={{ position: "absolute", right: 10, top: 10, width: 36, height: 36, border: "none", background: "none", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlX size={20} color={T.inkFaint} /></button>
      <div style={{ textAlign: "center", fontSize: 11.5, fontWeight: 900, color: T.ink, display: "flex", justifyContent: "center", alignItems: "baseline", gap: 6 }}><GloobalWordmark /><SoocialWordmark /></div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginTop: 6 }}><span style={{ fontSize: 17, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay }}>Connect as</span><span style={{ fontSize: 11.5, fontWeight: 800, color: T.inkSoft, background: T.surfaceAlt, padding: "3px 9px", borderRadius: 999 }}>{accounts ? `${onCount} of ${list.length} on` : `${list.length}`}</span></div>
      <div style={{ textAlign: "center", fontSize: 12.5, color: T.inkSoft, marginTop: 3, lineHeight: 1.45, padding: "0 12px" }}>Each one has its own posts, followers and status.</div>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${many ? 3 : Math.max(1, list.length)}, minmax(0, 1fr))`, gap: "18px 4px", marginTop: 18 }}>
        {list.map((f) => {
          const a = (accounts && accounts[f.as]) || null; const isOn = Boolean(a && a.on); const using = f.as === face.as; const shop = f.kind === "shop";
          const key = shop ? f.handle : "self";
          return <div key={f.as} style={{ minWidth: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
            <button type="button" data-testid={`social-as-${key}`} aria-label={isOn ? `${nameOf(f)}: open profile` : `${nameOf(f)}: turn on`} onClick={() => (isOn ? onOpen(f) : setAsk({ f, on: true }))} className="v2-tap" style={{ minWidth: 0, maxWidth: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, border: "none", background: "none", padding: "2px 2px 0", cursor: "pointer", fontFamily: T.fontBody }}>
              <span style={{ position: "relative", padding: 3, borderRadius: "50%", background: using && isOn ? T.gradButton : "transparent", border: isOn ? "none" : `2px dashed ${T.inkFaint}`, display: "flex" }}>
                <span style={{ borderRadius: "50%", padding: 2, background: card, display: "flex", filter: isOn ? "none" : "grayscale(0.8)", opacity: isOn ? 1 : 0.7 }}>{faceOf(f, 60)}</span>
                {using ? <span aria-hidden="true" style={{ position: "absolute", right: 0, bottom: 0, width: 22, height: 22, borderRadius: "50%", background: T.positive || "#16A34A", border: `2px solid ${card}`, display: "flex", alignItems: "center", justifyContent: "center" }}><HlCheck size={12} color="#fff" strokeWidth={3} /></span>
                  : shop ? <span aria-hidden="true" style={{ position: "absolute", right: 0, bottom: 0, width: 22, height: 22, borderRadius: "50%", background: T.accentSoft, border: `2px solid ${card}`, display: "flex", alignItems: "center", justifyContent: "center" }}><HlStore size={11} color={T.accent} /></span> : null}
              </span>
              <span style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 3, maxWidth: "100%", minWidth: 0 }}><span style={{ minWidth: 0, fontSize: 13, fontWeight: 800, color: isOn ? T.ink : T.inkSoft, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{shop ? <CreatorHandleText handle={f.handle} icon={false} /> : String(nameOf(f)).split(" ")[0]}</span>{isOn ? <HellooBadge tier={(a && a.badge) || 1} size={11.5} /> : null}</span>
              <span style={{ fontSize: 11, fontWeight: 700, color: T.inkFaint, marginTop: -4, whiteSpace: "nowrap" }}>{a ? (isOn ? `${socialCount(a.followers)} followers` : "Hidden") : "…"}</span>
            </button>
            <div style={{ display: "flex", alignItems: "center", marginTop: 2 }}>
              <span style={{ width: 40, height: 24, display: "flex", alignItems: "center", justifyContent: "center" }}><span style={{ transform: "scale(0.8)", display: "flex" }}><SocialSwitch on={isOn} busy={busy === f.as || a === null} label={`${nameOf(f)} on Soocial`} testid={`social-on-${key}`} onChange={(v) => setAsk({ f, on: v })} /></span></span>
            </div>
          </div>;
        })}
      </div>
      <div style={{ textAlign: "center", fontSize: 11.5, color: T.inkFaint, marginTop: 14, lineHeight: 1.5 }}>Tap a picture for its profile · your chats stay the same</div>
    </div>
    {ask ? <div onClick={(e) => e.stopPropagation()}><HellooSheet title={ask.on ? `Turn on ${nameOf(ask.f)}?` : `Turn off ${nameOf(ask.f)}?`} onClose={() => setAsk(null)} zIndex={90}>
      <div data-testid="social-on-confirm" onClick={(e) => e.stopPropagation()} style={{ fontSize: 14, color: T.inkSoft, lineHeight: 1.55, marginBottom: 16 }}>{ask.on
        ? "People on Helloo can find this profile, see its posts and status, and follow it. You can post, like and comment as it. Turn it off any time."
        : "Its profile, posts and status are hidden from everyone, and you can't post or comment as it, until you turn it on again. Nothing is deleted."}</div>
      <div style={{ display: "flex", gap: 10 }} onClick={(e) => e.stopPropagation()}><HellooSecondary onClick={() => setAsk(null)}>Not now</HellooSecondary><span data-testid="social-on-go" style={{ display: "flex", flex: 1 }}><HellooPrimary disabled={Boolean(busy)} color={ask.on ? (T.positive || "#16A34A") : (T.negative || "#DC2626")} onClick={go}>{busy ? "…" : ask.on ? "Turn on" : "Turn off"}</HellooPrimary></span></div>
    </HellooSheet></div> : null}
  </div>;
}

function HellooSocialHome({ me, faces, photos, chats = [], onSendPost, openPost = "", onPostOpened, onCards, onOpenChat, onCall, onTip, onShopItem, onShop, onToast, composeTick, onPhoto, onView, onSendText, openCollection = "", onCollectionOpened }) {
  useGloobalViewPass();
  const myId = me.accountId || me.id || "";
  const [as, setAs] = useStateH40(() => socialFaceLoad(myId));
  const [who, setWho] = useStateH40(false);
  // Which of your social profiles are on (null until known).
  const [accounts, setAccounts] = useStateH40(null);
  const loadAccounts = useCallbackH40(() => { socialApi.accounts().then((r) => setAccounts(r.accounts || {})).catch(() => {}); }, []);
  useEffectH40(() => { loadAccounts(); }, [loadAccounts]);
  const list = (faces || []).length ? faces : [{ as: "self", kind: "self", accountId: myId, gloobalId: me.gloobalId, name: me.name }];
  const face = list.find((f) => f.as === as) || list[0];
  // A shop that is no longer yours: back to yourself.
  useEffectH40(() => { if (faces && faces.length && !faces.some((f) => f.as === as)) { socialFaceSave(myId, "self"); setAs("self"); } }, [faces, as]);
  const [view, setView] = useStateH40("feed");
  // The heart: activity panel and how much is new.
  const [activity, setActivity] = useStateH40(false);
  // Reels or videos, full screen ("reel" | "video" | ""), and My activity.
  const [reels, setReels] = useStateH40("");
  const [mine, setMine] = useStateH40(false);
  const [connectFor, setConnectFor] = useStateH40(null);
  const [unread, setUnread] = useStateH40(0);
  const countActivity = useCallbackH40(() => { socialApi.activityCount().then((r) => setUnread(Number(r.unread) || 0)).catch(() => {}); }, []);
  useEffectH40(() => { countActivity(); const t = setInterval(countActivity, 60000); return () => clearInterval(t); }, [countActivity]);
  // For you ⇄ Explore by swiping left and right.
  const swipe = useRefH40(null);
  const onSwipeStart = (e) => { const t = e.touches && e.touches[0]; swipe.current = t && !socialSideScroller(e.target) ? { x: t.clientX, y: t.clientY } : null; };
  const onSwipeEnd = (e) => {
    const st = swipe.current; swipe.current = null;
    const t = e.changedTouches && e.changedTouches[0];
    if (!st || !t) return;
    const dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.6) return;
    if (dx < 0 && view === "feed") setView("explore");
    if (dx > 0 && view === "explore") setView("feed");
  };
  const [feed, setFeed] = useStateH40(null);
  // The shop side: milestones of the shops it follows (from the feed).
  const [milestones, setMilestones] = useStateH40([]);
  const [feedErr, setFeedErr] = useStateH40("");
  const [ex, setEx] = useStateH40(null);
  const [see, setSee] = useStateH40(socialSeeRead);
  const [tag, setTag] = useStateH40("");
  const [filter, setFilter] = useStateH40(false);
  const [stories, setStories] = useStateH40([]);
  const [story, setStory] = useStateH40(null);
  const [q, setQ] = useStateH40("");
  const [found, setFound] = useStateH40(null);
  const [follows, setFollows] = useStateH40({});
  const [unfollow, setUnfollow] = useStateH40(null);
  const [sharing, setSharing] = useStateH40(null);
  // Opened from a chat: fetch that one post and show it.
  // "boost:ID" (a boost's finished notice) opens that post's boost numbers.
  useEffectH40(() => { if (!openPost) return; let live = true; const boostIt = openPost.startsWith("boost:"); socialApi.one(boostIt ? openPost.slice(6) : openPost).then((r) => { if (live && r.post) { if (boostIt) setBoosting(r.post); else setOpen(r.post); } }).catch((e) => onToast((e && e.message) || "That post is gone.")).then(() => { if (onPostOpened) onPostOpened(); }); return () => { live = false; }; }, [openPost]);
  const [profile, setProfile] = useStateH40(null);
  const [open, setOpen] = useStateH40(null);
  const [talk, setTalk] = useStateH40(null);
  const [more, setMore] = useStateH40(null);
  // Boosting one of your posts: its screen (make one, or see how it is going).
  const [boosting, setBoosting] = useStateH40(null);
  const [clipsFor, setClipsFor] = useStateH40(null);
  const [compose, setCompose] = useStateH40("");
  // The phone's Back closes what is open on top, newest first, before it
  // leaves Social (the Create sheet and other sheets say so themselves).
  useHellooBackLayer(view === "explore", () => setView("feed"));
  // Helloo hides its side menu while Explore is open (Back brings it back).
  useEffectH40(() => { if (onView) onView(view); }, [view]);
  useEffectH40(() => () => { if (onView) onView("feed"); }, []);
  useHellooBackLayer(Boolean(reels), () => setReels(""));
  // Saved: the screen, one collection, and "which collection?" after a save.
  const [saved, setSaved] = useStateH40(false);
  const [shelf, setShelf] = useStateH40(null); // { all } | { id }
  const [collectFor, setCollectFor] = useStateH40(null);
  const [savedTick, setSavedTick] = useStateH40(0);
  // Shared with me: the shelf, and how many are new (a dot on Reels and Saved).
  const [sharedOpen, setSharedOpen] = useStateH40(false);
  const [sharedList, setSharedList] = useStateH40(null);
  const [sharedNew, setSharedNew] = useStateH40(0);
  const countShared = () => socialApi.sharedCount().then((r) => setSharedNew(r.new || 0)).catch(() => {});
  useEffectH40(() => { countShared(); }, [as]);
  // A collection somebody shared, tapped in a chat or opened by its link.
  useEffectH40(() => { if (!openCollection) return; setShelf({ id: openCollection }); if (onCollectionOpened) onCollectionOpened(); }, [openCollection]);
  useHellooBackLayer(mine, () => setMine(false));
  useHellooBackLayer(Boolean(activity), () => setActivity(false));
  useHellooBackLayer(Boolean(profile), () => setProfile(null));
  useHellooBackLayer(Boolean(open), () => setOpen(null));
  useHellooBackLayer(Boolean(compose) && compose !== "pick", () => setCompose(""));
  const [muted, setMuted] = useStateH40(true);
  const seen = (cards) => { if (onCards) onCards(cards.filter(Boolean)); };

  const loadFeed = useCallbackH40(() => {
    setFeedErr("");
    socialQuietPlace().then((w) => socialApi.feed(w ? `?lat=${w.lat.toFixed(3)}&lng=${w.lng.toFixed(3)}` : "")).then((r) => { setFeed(r.posts || []); setMilestones(r.milestones || []); seen((r.posts || []).map((p) => p.author).concat((r.milestones || []).map((m) => m.shop))); }).catch((err) => setFeedErr((err && err.message) || "Couldn't load posts."));
  }, []);
  const loadExplore = useCallbackH40((topics, t) => {
    socialApi.explore(topics, t).then((r) => { setEx(r); seen((r.grid || []).map((p) => p.author)); }).catch(() => setEx({ error: true, grid: [], tags: [] }));
  }, []);
  const loadStories = useCallbackH40(() => {
    socialApi.stories().then((r) => { setStories(r.people || []); seen((r.people || []).map((g) => g.author)); }).catch(() => {});
  }, []);
  useEffectH40(() => { loadStories(); }, [loadStories, as]);
  useEffectH40(() => { loadFeed(); }, [loadFeed, as]);
  useEffectH40(() => { if (view === "explore") { setEx(null); loadExplore(see, tag); } }, [view, see, tag, loadExplore, as]);
  // The + : a shop is offered its question to other shops too.
  useEffectH40(() => { if (composeTick) setCompose(face && face.kind === "shop" ? "pick" : "post"); }, [composeTick]);
  useEffectH40(() => {
    const term = q.trim();
    if (term.length < 2) { setFound(null); return undefined; }
    const t = setTimeout(() => socialApi.search(term).then((r) => { setFound(r); seen(r.people || []); }).catch(() => setFound({ people: [], posts: [] })), 300);
    return () => clearTimeout(t);
  }, [q]);

  // One post changed (a like, a new comment count) — everywhere it shows.
  const patch = (id, fn) => {
    const up = (list) => (list ? list.map((p) => (p.id === id ? fn(p) : p)) : list);
    setFeed(up);
    setEx((e) => (e && !e.error ? Object.assign({}, e, { grid: up(e.grid), trending: up(e.trending), learn: up(e.learn) }) : e));
    setProfile((pr) => (pr && pr.grid ? Object.assign({}, pr, { grid: up(pr.grid) }) : pr));
    setOpen((o) => (o && o.id === id ? fn(o) : o));
    setReelList((r) => (r ? Object.assign({}, r, { posts: up(r.posts) }) : r));
    setMineList((m) => (m ? Object.assign({}, m, { items: m.items.map((it) => (it.post && it.post.id === id ? Object.assign({}, it, { post: fn(it.post) }) : it)) }) : m));
    setSharedList((l) => (l ? Object.assign({}, l, { items: l.items.map((it) => (it.post.id === id ? Object.assign({}, it, { post: fn(it.post) }) : it)) }) : l));
  };
  const [reelList, setReelList] = useStateH40(null); // { format, posts, before, end }
  const [mineList, setMineList] = useStateH40(null); // { type, items }
  const drop = (id) => {
    const out = (list) => (list ? list.filter((p) => p.id !== id) : list);
    setFeed(out); setEx((e) => (e && !e.error ? Object.assign({}, e, { grid: out(e.grid), trending: out(e.trending), learn: out(e.learn) }) : e)); setProfile((pr) => (pr && pr.grid ? Object.assign({}, pr, { grid: out(pr.grid) }) : pr)); setOpen(null);
  };
  const openProfile = (card) => {
    setProfile({ card, loading: true });
    socialApi.profile(card.gloobalId, card.side === "self" ? "self" : "").then((r) => { setProfile({ card: r.profile, profile: r.profile, grid: r.grid || [] }); setFollows((f) => Object.assign({}, f, { [socialFollowKey(r.profile)]: r.profile.isFollowing })); seen([r.profile]); }).catch((err) => setProfile({ card, error: (err && err.message) || "Couldn't open that profile." }));
  };
  const openMine = () => openProfile({ gloobalId: face.gloobalId || me.gloobalId, accountId: face.accountId || myId, name: face.name || me.name, side: face.kind === "shop" ? "shop" : "self" });
  const useAs = (f) => { setWho(false); if (f.as === as) return; socialFaceSave(myId, f.as); setFeed(null); setEx(null); setStories([]); setProfile(null); setOpen(null); setFollows({}); setAs(f.as); onToast(f.kind === "shop" ? `Soocial as ${f.name || "your shop"}` : "Soocial as yourself"); };
  const isOff = Boolean(accounts && accounts[face.as] && !accounts[face.as].on);
  const setOn = async (f, on) => {
    try {
      await socialApi.setOn(f.as, on);
      setAccounts((m) => Object.assign({}, m, { [f.as]: Object.assign({}, (m && m[f.as]) || { posts: 0, followers: 0 }, { on }) }));
      const name = f.kind === "shop" ? (f.handle || f.name) : "Your profile";
      onToast(on ? `${name} is on Soocial` : `${name} is off · hidden from everyone`);
      if (on && f.as !== face.as) useAs(f);
      loadAccounts();
    } catch (e) { onToast((e && e.message) || "Couldn't change that."); throw e; }
  };
  const act = {
    toast: (t) => onToast(t),
    like: (post, on) => { patch(post.id, (p) => Object.assign({}, p, { liked: on, likes: Math.max(0, p.likes + (on ? 1 : -1)) })); socialApi.like(post.id, on).then((r) => patch(post.id, (p) => Object.assign({}, p, { liked: r.liked, likes: r.likes }))).catch(() => patch(post.id, (p) => Object.assign({}, p, { liked: !on, likes: Math.max(0, p.likes + (on ? -1 : 1)) }))); },
    // Follow / unfollow. The button flips at once and goes back if the server
    // says no — with the server's own reason (e.g. your profile is off).
    follow: (card, on) => { const was = act.isFollowing(card); const fk = socialFollowKey(card); setFollows((f) => Object.assign({}, f, { [fk]: on })); socialApi.follow(card.accountId, on, card.side).then((r) => { setFollows((f) => Object.assign({}, f, { [fk]: Boolean(r.following) })); setProfile((pr) => (pr && pr.profile && pr.profile.accountId === card.accountId && (pr.profile.side || "self") === (card.side || "self") ? Object.assign({}, pr, { profile: Object.assign({}, pr.profile, { isFollowing: r.following, followsMe: r.followsMe, followers: r.followers }) }) : pr && pr.profile && pr.profile.isMe && was !== Boolean(r.following) ? Object.assign({}, pr, { profile: Object.assign({}, pr.profile, { following: Math.max(0, (pr.profile.following || 0) + (r.following ? 1 : -1)) }) }) : pr)); onToast(r.following ? `Following ${card.handle || card.name || ""}`.trim() : "Unfollowed"); }).catch((e) => { setFollows((f) => Object.assign({}, f, { [fk]: was })); onToast((e && e.message) || (on ? "Couldn't follow right now." : "Couldn't unfollow right now.")); }); },
    askUnfollow: (card) => setUnfollow(card),
    followsMe: (card) => Boolean(card && card.followsMe),
    // (On a profile, `following` is how many it follows — a number, not a yes.)
    isFollowing: (card) => Boolean(card && (follows[socialFollowKey(card)] ?? (typeof card.following === "boolean" ? card.following : undefined) ?? card.isFollowing ?? false)),
    profile: openProfile,
    comments: (post) => setTalk(post),
    more: (post) => setMore(post),
    tip: (card) => onTip(card),
    toast: (t) => onToast(t),
    shopItem: (item) => onShopItem(item),
    // (16 Dec) A shop's post: its price list, in a chat with the shop.
    shop: (card) => onShop && onShop(card),
    tag: (t) => { setProfile(null); setOpen(null); setQ(""); setTag(t); setView("explore"); },
    // Share: to people in Helloo (a card that opens the post for a signed-in
    // person), or a sealed note outside it.
    share: (post) => setSharing(post),
    // Share again to your followers, and keep for later (only you see it).
    repost: (post, on) => { patch(post.id, (p) => Object.assign({}, p, { reposted: on, reposts: Math.max(0, (p.reposts || 0) + (on ? 1 : -1)) })); socialApi.repost(post.id, on).then((r) => { patch(post.id, (p) => Object.assign({}, p, { reposted: r.reposted, reposts: r.reposts })); onToast(on ? "Shared to your followers" : "Taken back"); }).catch((e) => { patch(post.id, (p) => Object.assign({}, p, { reposted: !on, reposts: Math.max(0, (p.reposts || 0) + (on ? -1 : 1)) })); onToast((e && e.message) || "Couldn't do that."); }); },
    save: (post, on) => { patch(post.id, (p) => Object.assign({}, p, { saved: on, saves: Math.max(0, (p.saves || 0) + (on ? 1 : -1)) })); socialApi.save(post.id, on).then((r) => { patch(post.id, (p) => Object.assign({}, p, { saved: r.saved, saves: r.saves })); if (on) setCollectFor(post); else onToast("Removed from saved"); }).catch(() => patch(post.id, (p) => Object.assign({}, p, { saved: !on, saves: Math.max(0, (p.saves || 0) + (on ? -1 : 1)) }))); },
    // Reels ⇄ Videos, one after another, full screen.
    reels: (format) => setReels(format === "video" ? "video" : "reel"),
    open: (post) => setOpen(post),
    // Saved, in collections of your own.
    saved: () => setSaved(true),
    collect: (post) => setCollectFor(post),
    mine: () => setMine(true),
    // From a reel to its full video.
    fullVideo: (reel) => { if (!reel.fullVideo) return; socialApi.one(reel.fullVideo).then((r) => { if (r && r.post) setOpen(r.post); }).catch(() => onToast("That video isn't up any more.")); },
    // From a clip of someone's paid film to the film (FilmClips.jsx): bought
    // from here, the clip's poster gets the film's clip share.
    fullFilm: (clip) => { if (!clip.clipOf) return; socialApi.one(clip.clipOf.film).then((r) => { if (r && r.post) setOpen(Object.assign({}, r.post, { viaClip: clip.id })); }).catch(() => onToast("That film isn't up any more.")); }
  };
  const posted = (post) => {
    setCompose(""); setView("feed");
    if (post.story) { loadStories(); onToast("Your status is up for 24 hours"); return; }
    setFeed((f) => [post, ...(f || [])]); onToast("Posted");
  };

  const head = <div style={{ position: "sticky", top: 0, zIndex: 5, background: `${HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg}F2`, backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", padding: "calc(10px + env(safe-area-inset-top, 0px)) 16px 8px" }}><div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}><span style={{ display: "flex", alignItems: "baseline", gap: "clamp(8px, 3vw, 14px)", minWidth: 0 }}>{[["feed", "For you"], ["explore", "Explore"]].map(([k, l]) => <button key={k} onClick={() => setView(k)} data-testid={`social-view-${k}`} aria-current={view === k ? "page" : undefined} className="v2-tap" style={{ border: "none", background: "none", padding: 0, cursor: "pointer", fontSize: view === k ? "clamp(19px, 6vw, 22px)" : "clamp(14.5px, 4.6vw, 17px)", fontWeight: 800, fontFamily: T.fontDisplay, color: view === k ? T.ink : T.inkFaint, letterSpacing: -0.4, whiteSpace: "nowrap" }}>{l}</button>)}</span><span style={{ display: "flex", gap: "clamp(7px, 2.5vw, 10px)", alignItems: "center", flexShrink: 0 }}>{view === "feed" ? <button onClick={() => setReels("reel")} aria-label="Reels and videos" title="Reels and videos" data-testid="social-reels-open" className="v2-tap" style={{ width: "clamp(38px, 12vw, 44px)", height: "clamp(38px, 12vw, 44px)", borderRadius: "50%", border: "none", background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: T.ink, flexShrink: 0, position: "relative" }}><SxReels size={21} color="currentColor" />{sharedNew ? <span data-testid="social-shared-dot" aria-label={`${sharedNew} shared with you`} style={{ position: "absolute", top: -2, right: -2, minWidth: 18, height: 18, padding: "0 5px", boxSizing: "border-box", borderRadius: 9, background: "#EF4444", color: "#fff", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{sharedNew}</span> : null}</button> : null}<button onClick={() => setActivity(true)} aria-label={unread ? `Activity · ${unread} new` : "Activity"} data-testid="social-heart" className="v2-tap" style={{ position: "relative", width: "clamp(38px, 12vw, 44px)", height: "clamp(38px, 12vw, 44px)", borderRadius: "50%", border: "none", background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: T.ink, flexShrink: 0 }}><SxHeart size={22} color={unread ? "#E11D48" : "currentColor"} fill={unread ? "#E11D48" : "none"} style={{ transition: "color 0.2s ease, fill 0.2s ease" }} />{unread ? <span data-testid="social-heart-count" style={{ position: "absolute", top: -3, right: -4, minWidth: 18, height: 18, padding: "0 5px", borderRadius: 9, background: T.negative || "#E23F45", color: "#fff", fontSize: 10.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center", border: `2px solid ${HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg}` }}>{unread > 9 ? "9+" : unread}</span> : null}</button><button onClick={() => { loadAccounts(); setWho(true); }} aria-label={`Your social profiles · using ${face.kind === "shop" ? (face.handle || face.name) : "Personal"}${isOff ? " (off)" : ""}`} data-testid="social-me" className="v2-tap" style={{ position: "relative", width: 44, height: 44, padding: 0, border: "none", background: "none", cursor: "pointer", flexShrink: 0 }}>
      <span style={{ position: "absolute", inset: 0, borderRadius: "50%", padding: 2.5, boxSizing: "border-box", background: isOff ? (T.line || "#D6D3E0") : T.gradButton, display: "flex" }}><span style={{ flex: 1, borderRadius: "50%", padding: 2, background: HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg, display: "flex", alignItems: "center", justifyContent: "center", opacity: isOff ? 0.6 : 1 }}>{face.kind === "shop" ? <SocialFace card={{ accountId: face.accountId, gloobalId: face.gloobalId, name: face.name, handle: face.handle, side: "shop" }} photos={photos} size={35} /> : <HellooMeAvatar me={me} size={35} />}</span></span>
      {list.length > 1 || face.kind === "shop" ? <span aria-hidden="true" style={{ position: "absolute", right: -3, bottom: -3, width: 19, height: 19, borderRadius: face.kind === "shop" ? 7 : "50%", background: face.kind === "shop" ? T.accent : (HT.cardBg || T.surface), border: `2px solid ${HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg}`, boxShadow: face.kind === "shop" ? "none" : "0 1px 3px rgba(0,0,0,0.18)", display: "flex", alignItems: "center", justifyContent: "center" }}>{face.kind === "shop" ? <HlStore size={10} color="#fff" /> : <HlChevron size={11} color={T.ink} style={{ transform: "rotate(90deg)" }} />}</span> : null}
    </button></span></div></div>;

  // Before people's pictures open: the fingerprint / face check (GLOOBAL
  // features/viewpass), shown above everything while it is due.
  const statusRow = <><GloobalSealedGate onSetup={() => { try { window.open("https://gloobalv3.netlify.app/", "_blank", "noopener"); } catch (e) { /* fine */ } }} /><SocialStatusRow people={stories} photos={photos} onAdd={() => (isOff ? setWho(true) : setCompose("pick"))} onOpen={(i) => setStory(i)} /></>;
  let body;
  if (view === "feed") {
    body = feed === null
      ? (feedErr ? <SocialNote title="Couldn't load posts" text={feedErr} action="Try again" onAction={loadFeed} /> : <SocialNote title="Loading…" />)
      : feed.length === 0
        ? <SocialNote title="Nothing here yet" text="Follow people and shops in Explore, or share the first picture." action="Explore" onAction={() => setView("explore")} second="New post" onSecond={() => setCompose("post")} />
        : <>{feed.map((p, i) => <span key={p.id} style={{ display: "contents" }}>{p.format === "ask" ? <SocialAskCard post={p} photos={photos} act={act} /> : <SocialPostCard post={p} photos={photos} act={act} muted={muted} onMuted={setMuted} />}{i === 0 && milestones.length ? milestones.map((m) => <SocialMilestone key={m.key + m.shop.accountId} m={m} photos={photos} act={act} onCheered={(n, on) => setMilestones((list) => list.map((x) => (x === m ? Object.assign({}, x, { cheers: n, cheered: on }) : x)))} />) : null}</span>)}<div style={{ height: 120 }} /></>;
  } else {
    body = <SocialExplore shopSide={face && face.kind === "shop"} ex={ex} see={see} tag={tag} onTag={setTag} onFilter={() => setFilter(true)} q={q} onQ={setQ} found={found} photos={photos} act={act} follows={follows} onOpen={setOpen} onToast={onToast} />;
  }

  return <HellooScreen><div data-testid="social-home" onTouchStart={onSwipeStart} onTouchEnd={onSwipeEnd} style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "block" }}>{head}{view === "feed" ? statusRow : null}{isOff ? <div data-testid="social-off-banner" style={{ margin: "4px 14px 10px", padding: "12px 14px", borderRadius: 18, background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, display: "flex", alignItems: "center", gap: 12 }}><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 800, color: T.ink }}>{face.kind === "shop" ? `${face.handle || face.name} is off` : "Your social profile is off"}</span><span style={{ display: "block", fontSize: 12.5, color: T.inkSoft, marginTop: 2, lineHeight: 1.4 }}>You can look around. Turn it on to post, follow, like and comment.</span></span><button onClick={() => setWho(true)} data-testid="social-turn-on" className="v2-tap" style={{ flexShrink: 0, border: "none", borderRadius: 999, padding: "9px 14px", background: T.gradButton, color: HT.onAccent || "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Turn on</button></div> : null}<div key={view} className="social-swap" style={{ animation: "socialSwap 0.22s ease-out" }}>{body}</div></div>
    {view === "explore" && !reels && !open && !profile && !activity && !mine && !compose && !saved && !shelf && !sharedOpen ? <button onClick={() => setReels("reel")} aria-label="Reels and videos" title="Reels and videos" data-testid="social-reels-fab" className="v2-tap" style={{ position: "absolute", left: "50%", transform: "translateX(-50%)", bottom: "calc(22px + env(safe-area-inset-bottom, 0px))", zIndex: 20, width: 62, height: 62, borderRadius: "50%", border: "none", background: T.gradButton, boxShadow: `0 14px 30px -10px rgba(${T.accentRgb},0.65)`, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" }}><SxReels size={27} color="currentColor" />{sharedNew ? <span data-testid="social-shared-dot" aria-label={`${sharedNew} shared with you`} style={{ position: "absolute", top: -2, right: -2, minWidth: 18, height: 18, padding: "0 5px", boxSizing: "border-box", borderRadius: 9, background: "#EF4444", color: "#fff", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{sharedNew}</span> : null}</button> : null}
    <style>{"@keyframes socialSwap{from{opacity:0.35;transform:translateX(" + (view === "explore" ? "18px" : "-18px") + ")}to{opacity:1;transform:none}}"}</style>
    {activity ? <SocialActivity onMine={() => { setActivity(false); setMine(true); }} photos={photos} onBack={() => { setActivity(false); countActivity(); }} onSeen={() => setUnread(0)} onProfile={(c) => { setActivity(false); openProfile(c); }} act={act} /> : null}
    {profile ? <SocialProfile state={profile} me={me} photos={photos} act={act} onEdited={(patch) => setProfile((st) => st && st.profile ? Object.assign({}, st, { profile: Object.assign({}, st.profile, patch) }) : st)} onPhoto={onPhoto} onBack={() => setProfile(null)} onOpen={setOpen} onMessage={onOpenChat} onCall={onCall} onShop={onShop} onCompose={() => setCompose("pick")} /> : null}
    {reels ? <SocialReels sharedNew={sharedNew} format={reels} onFormat={setReels} list={reelList} setList={setReelList} photos={photos} act={act} muted={muted} onMuted={setMuted} onBack={() => setReels("")} /> : null}
    {saved ? <SocialSaved key={savedTick} onBack={() => setSaved(false)} onOpen={(c) => setShelf(c)} onToast={onToast} onShared={() => setSharedOpen(true)} /> : null}
    {sharedOpen ? <SocialSharedShelf list={sharedList} setList={setSharedList} photos={photos} act={act} muted={muted} onMuted={setMuted} onToast={onToast} onReply={(c) => onOpenChat(c)} onBack={() => { setSharedOpen(false); setSharedNew(0); setSavedTick((n) => n + 1); }} /> : null}
    {shelf ? <SocialCollectionPage which={shelf} chats={chats} photos={photos} onSend={onSendText} onToast={onToast} onOpen={setOpen} onChanged={() => setSavedTick((n) => n + 1)} onBack={() => setShelf(null)} /> : null}
    {mine ? <SocialMyActivity list={mineList} setList={setMineList} photos={photos} act={act} onBack={() => setMine(false)} /> : null}
    {open ? <SocialViewer post={open} photos={photos} act={act} muted={muted} onMuted={setMuted} onBack={() => setOpen(null)} /> : null}
    {talk ? <SocialComments post={talk} photos={photos} onCards={seen} onCount={(n) => patch(talk.id, (p) => Object.assign({}, p, { comments: n }))} onClose={() => setTalk(null)} onToast={onToast} onMention={(c) => { setTalk(null); setOpen(null); act.profile(c); }} /> : null}
    {connectFor ? <SocialFullVideoPick current={connectFor.fullVideo || ""} onClose={() => setConnectFor(null)} onPick={(v) => { const reel = connectFor; setConnectFor(null); socialApi.fullVideo(reel.id, v ? v.id : null).then((r) => { patch(reel.id, (p) => Object.assign({}, p, { fullVideo: r.fullVideo })); onToast(r.fullVideo ? "Full video connected · swipe across to it" : "Full video taken off"); }).catch((e) => onToast((e && e.message) || "Couldn't do that.")); }} /> : null}
    {boosting ? <SocialBoost post={boosting} onClose={() => setBoosting(null)} onToast={onToast} /> : null}
    {clipsFor ? <HellooFilmClipsSheet post={clipsFor} onClose={() => setClipsFor(null)} onToast={onToast} /> : null}
    {more ? <HellooSheet label="Post" onClose={() => setMore(null)}><HellooCard>{(more.mine
      ? [[SxBoost, "Boost post", () => { const r = more; setMore(null); setBoosting(r); }], ...(more.format === "video" && more.pay && more.pay.mode !== "free" ? [[SxVideo, "Clips by others", () => { const r = more; setMore(null); setClipsFor(r); }]] : []), ...(more.format === "reel" ? [[SxVideo, more.fullVideo ? "Change the full video" : "Connect the full video", () => { const r = more; setMore(null); setConnectFor(r); }]] : []), [HlTrash, "Delete post", () => { const id = more.id; setMore(null); socialApi.remove(id).then(() => { drop(id); onToast("Post deleted"); }).catch((err) => onToast((err && err.message) || "Couldn't delete it.")); }, true]]
      : [[HlUser, "View profile", () => { const a = more.author; setMore(null); openProfile(a); }], [HlChat, "Message", () => { const a = more.author; setMore(null); onOpenChat(a); }], [HlFlag, "Report", () => { const id = more.id; setMore(null); socialApi.report(id, "").then(() => onToast("Reported · thank you")).catch(() => onToast("Couldn't report right now.")); }, true]]
    ).map(([Icon, title, fn, danger], i) => <HellooRow key={title} Icon={Icon} title={title} first={i === 0} onPress={fn} danger={danger} color={danger ? T.negative : T.accent} />)}</HellooCard></HellooSheet> : null}
    {story !== null && stories[story] ? <SocialStatusViewer people={stories} start={story} photos={photos} muted={muted} onMuted={setMuted} onToast={onToast} onMessage={onOpenChat} onClose={() => setStory(null)} onProfile={(c) => { setStory(null); openProfile(c); }} onDelete={(id) => { setStory(null); socialApi.remove(id).then(() => { loadStories(); onToast("Status removed"); }).catch(() => onToast("Couldn't remove it.")); }} /> : null}
    {who ? <SocialProfilesSheet me={me} list={list} face={face} photos={photos} accounts={accounts} onUse={useAs} onSet={setOn} onOpen={(f) => { setWho(false); if (f.as !== face.as) useAs(f); openProfile({ gloobalId: f.gloobalId || me.gloobalId, accountId: f.accountId || myId, name: f.name || me.name, side: f.kind === "shop" ? "shop" : "self" }); }} onClose={() => setWho(false)} /> : null}
    {filter ? <SocialFilter see={see} tag={tag} tags={(ex && ex.tags) || []} onClose={() => setFilter(false)} onSave={(nextSee, nextTag) => { socialSeeWrite(nextSee); setSee(nextSee); setTag(nextTag); setFilter(false); onToast(nextSee.length ? "Saved · Explore shows what you picked" : "Explore shows everything"); }} /> : null}
    {collectFor ? <SocialCollectPick post={collectFor} onToast={onToast} onSaved={() => setSavedTick((n) => n + 1)} onOpenSaved={() => { setSaved(true); }} onClose={() => setCollectFor(null)} /> : null}
    {sharing ? <SocialShareSheet post={sharing} chats={chats} photos={photos} onClose={() => setSharing(null)} onToast={onToast} /> : null}
    {unfollow ? <HellooSheet title="Unfollow?" label="Unfollow" zIndex={70} onClose={() => setUnfollow(null)}><div data-testid="social-unfollow-sheet" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, padding: "4px 4px 6px", fontFamily: T.fontBody }}>
      <SocialFace card={unfollow} photos={photos} size={64} />
      <SocialName card={unfollow} size={16} />
      <div style={{ fontSize: 13.5, color: T.inkSoft, textAlign: "center", lineHeight: 1.45, maxWidth: 300 }}>Their posts and status stop showing first for you. They are not told, and you can follow again any time.</div>
      <button data-testid="social-unfollow-yes" onClick={() => { const c = unfollow; setUnfollow(null); act.follow(c, false); }} className="v2-tap" style={{ width: "100%", height: 48, marginTop: 6, borderRadius: 14, border: "none", background: `${T.negative}14`, color: T.negative, fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Unfollow</button>
      <button onClick={() => setUnfollow(null)} className="v2-tap" style={{ width: "100%", height: 46, borderRadius: 14, border: "none", background: T.surfaceAlt, color: T.ink, fontSize: 15, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Keep following</button>
    </div></HellooSheet> : null}
    {compose === "pick" ? <HellooSheet title="Create" onClose={() => setCompose("")}><div data-testid="social-create" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>{(face && face.kind === "shop" ? SOCIAL_SHOP_KINDS : SOCIAL_KINDS).map(([k, Icon, label, note]) => <span key={k} data-testid={k === "story" ? "social-add-status" : `social-add-${k}`} style={{ display: "flex", minWidth: 0 }}><button onClick={() => setCompose(k === "story" ? "status" : k)} className="v2-tap" style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 8, padding: "14px 14px 12px", borderRadius: 20, border: "none", background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody, minWidth: 0 }}><span style={{ width: 44, height: 44, borderRadius: 14, background: T.accentSoft, display: "flex", alignItems: "center", justifyContent: "center" }}><Icon size={22} color={T.accent} /></span><span style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>{label}</span><span style={{ fontSize: 12, color: T.inkSoft, lineHeight: 1.35 }}>{note}</span></button></span>)}</div></HellooSheet> : null}
    {compose === "ask" ? <SocialAskComposer asName={face.handle || face.name} onClose={() => setCompose("")} onPosted={posted} onToast={onToast} /> : null}
    {compose === "post" || compose === "reel" || compose === "video" || compose === "status" ? <SocialComposer photos={photos} kind={compose === "status" ? "story" : compose} onKind={(k) => setCompose(k === "story" ? "status" : k)} me={me} asName={face.kind === "shop" ? (face.handle || face.name) : (face.name || me.name)} status={compose === "status"} onClose={() => setCompose("")} onPosted={posted} onToast={onToast} /> : null}
  </HellooScreen>;
}

function SocialNote({ title, text, action, onAction, second, onSecond }) {
  return <div style={{ padding: "40px 24px", textAlign: "center" }}><div style={{ fontSize: 17, fontWeight: 800, color: T.ink, fontFamily: T.fontDisplay }}>{title}</div>{text ? <div style={{ fontSize: 13.5, color: T.inkSoft, marginTop: 6, lineHeight: 1.45 }}>{text}</div> : null}{action ? <div style={{ display: "flex", gap: 10, marginTop: 18 }}><HellooPrimary onClick={onAction}>{action}</HellooPrimary>{second ? <HellooSecondary onClick={onSecond}>{second}</HellooSecondary> : null}</div> : null}</div>;
}

// ── Explore ─────────────────────────────────────────────────────────────
function SocialExplore({ shopSide = false, ex, see, tag, onTag, onFilter, q, onQ, found, photos, act, follows, onOpen, onToast }) {
  const n = see.length + (tag ? 1 : 0);
  const search = <div style={{ display: "flex", gap: 8, padding: "2px 16px 6px" }}><label style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 10, height: 48, borderRadius: 16, background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, padding: "0 16px" }}><HlSearch size={18} color={T.inkFaint} /><input value={q} onChange={(e) => onQ(e.target.value)} placeholder="People, shops, #hashtags" data-testid="social-search" style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 15, color: T.ink, fontFamily: T.fontBody }} />{q ? <button onClick={() => onQ("")} aria-label="Clear" style={{ border: "none", background: "none", padding: 0, cursor: "pointer", display: "flex" }}><HlX size={17} color={T.inkFaint} /></button> : null}</label><button onClick={onFilter} aria-label="Filter" data-testid="social-filter" className="v2-tap" style={{ position: "relative", width: 48, height: 48, borderRadius: 16, border: "none", background: n ? T.accentSoft : (HT.cardBg || T.surface), boxShadow: n ? `inset 0 0 0 1.5px ${T.accent}` : (HT.cardShadow ?? T.shadowCard), display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><SxFilter size={19} color={n ? T.accent : T.ink} />{n ? <span style={{ position: "absolute", right: -3, top: -3, minWidth: 18, height: 18, borderRadius: 9, background: T.accent, color: "#fff", fontSize: 10.5, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{n}</span> : null}</button></div>;
  if (q.trim().length >= 2) {
    return <>{search}{!found ? <SocialNote title="Looking…" /> : (found.people || []).length + (found.posts || []).length === 0 ? <SocialNote title="Nothing by that name yet" text="Try a shop's handle, part of a name, or a #hashtag." /> : <>
      {(found.people || []).length ? <div style={{ padding: "8px 16px" }}><HellooCard>{found.people.map((c, i) => <SocialPersonRow key={c.accountId + c.side} card={c} photos={photos} first={i === 0} act={act} following={follows[socialFollowKey(c)]} />)}</HellooCard></div> : null}
      {(found.posts || []).length ? <div style={{ paddingTop: 8 }}><SocialGrid posts={found.posts} onOpen={onOpen} /></div> : null}
      <div style={{ height: 120 }} /></>}</>;
  }
  const tags = ((ex && ex.tags) || []).map((t) => t.tag);
  const chips = [...(tag && !tags.includes(tag) ? [tag] : []), ...tags];
  return <>{search}
    {see.length || chips.length ? <div data-testid="social-explore-chips" style={{ display: "flex", gap: 8, overflowX: "auto", padding: "6px 16px 10px", scrollbarWidth: "none" }}>
      {see.map((k) => { const t = SOCIAL_TOPICS.find((x) => x[0] === k); return <SocialChip key={k} on onClick={onFilter}>{t[1]} {t[2]}</SocialChip>; })}
      {chips.map((t) => <SocialChip key={t} on={tag === t} onClick={() => onTag(tag === t ? "" : t)} testid={`social-tagchip-${t}`}>#{t}{tag === t ? <HlX size={13} color={T.accent} /> : null}</SocialChip>)}
    </div> : null}
    {tag ? <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "4px 16px 12px" }}><span style={{ width: 44, height: 44, borderRadius: 15, background: T.accentSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><SxHash size={21} color={T.accent} /></span><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 18, fontWeight: 800, fontFamily: T.fontDisplay, color: T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>#{tag}</span><span style={{ display: "block", fontSize: 12, color: T.inkSoft }}>{ex ? `${(ex.grid || []).length}${(ex.grid || []).length >= 30 ? "+" : ""} ${(ex.grid || []).length === 1 ? "post" : "posts"}` : "…"}</span></span><button onClick={() => socialCopy(`#${tag}`, onToast)} data-testid="social-tag-copy" className="v2-tap" style={{ height: 36, padding: "0 12px", borderRadius: 12, border: "none", background: T.surfaceAlt, color: T.ink, display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, flexShrink: 0 }}><SxCopy size={14} color={T.ink} />Copy</button></div> : null}
    {shopSide && ex && !tag && !see.length ? <SocialShopExplore ex={ex} photos={photos} act={act} onOpen={onOpen} onTag={onTag} /> : null}
    {!ex ? <SocialNote title="Loading…" /> : (ex.grid || []).length ? <>{shopSide && !tag && !see.length ? <div style={{ fontSize: 11, fontWeight: 800, letterSpacing: 0.8, textTransform: "uppercase", color: T.inkFaint, margin: "16px 16px 8px" }}>More from shops</div> : null}<SocialGrid posts={ex.grid} onOpen={onOpen} masonry /></> : <SocialNote title={ex.error ? "Couldn't load Explore" : "No posts here yet"} text={ex.error ? "Check your connection and try again." : n ? "Nothing matches what you picked yet. Change the filter to see more." : "Be the first to post."} action={n && !ex.error ? "Change filter" : undefined} onAction={onFilter} />}
    <div style={{ height: 120 }} />
  </>;
}
// What a person wants Explore to show: categories (kept on the phone) and,
// if they like, one hashtag.
function SocialFilter({ see, tag, tags, onClose, onSave }) {
  const [pick, setPick] = useStateH40(see);
  const [t, setT] = useStateH40(tag);
  const clean = (v) => (socialTagsIn(`#${String(v).replace(/^#+/, "")}`)[0] || "");
  const label = (text) => <div style={{ fontSize: 13, fontWeight: 800, color: T.inkSoft, margin: "4px 0 8px" }}>{text}</div>;
  return <HellooSheet title="What you want to see" onClose={onClose} zIndex={70}><div data-testid="social-filter-sheet">
    {label("Categories")}
    <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>{SOCIAL_TOPICS.map(([k, e, l]) => { const on = pick.includes(k); return <SocialChip key={k} on={on} testid={`social-see-${k}`} onClick={() => setPick((p) => (on ? p.filter((x) => x !== k) : [...p, k]))}>{e} {l}</SocialChip>; })}</div>
    {label("Hashtag")}
    <label style={{ display: "flex", alignItems: "center", gap: 8, height: 46, borderRadius: 14, border: `1px solid ${T.line}`, background: T.surface, padding: "0 14px", marginBottom: 10 }}><SxHash size={17} color={T.inkFaint} /><input value={t} onChange={(e) => setT(e.target.value.replace(/[#\s]/g, "").slice(0, 30))} placeholder="any hashtag" data-testid="social-filter-tag" style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 15, color: T.ink, fontFamily: T.fontBody }} />{t ? <button onClick={() => setT("")} aria-label="Clear hashtag" style={{ border: "none", background: "none", padding: 0, cursor: "pointer", display: "flex" }}><HlX size={16} color={T.inkFaint} /></button> : null}</label>
    {tags.length ? <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 14 }}>{tags.slice(0, 10).map((x) => <SocialChip key={x.tag} on={clean(t) === x.tag} onClick={() => setT(clean(t) === x.tag ? "" : x.tag)}>#{x.tag}</SocialChip>)}</div> : null}
    <div style={{ fontSize: 12, color: T.inkSoft, lineHeight: 1.4, marginBottom: 12 }}>Your categories are saved on this phone. Explore opens with them every time until you change them.</div>
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}><span data-testid="social-filter-save" style={{ display: "flex" }}><HellooPrimary onClick={() => onSave(pick, clean(t))}>Save</HellooPrimary></span><HellooSecondary onClick={() => onSave([], "")}>Show everything</HellooSecondary></div>
  </div></HellooSheet>;
}

// ── Status: a day-long picture or video, in a row above the feed ────────
function SocialStatusRow({ people, photos, onAdd, onOpen }) {
  const cell = (key, inner, label, fn, testid, who) => <button key={key} onClick={fn} data-testid={testid} aria-label={label} className="v2-tap" style={{ flexShrink: 0, width: 68, display: "flex", flexDirection: "column", alignItems: "center", gap: 5, border: "none", background: "none", padding: 0, cursor: "pointer", fontFamily: T.fontBody }}>{inner}<span style={{ width: "100%", fontSize: 11.5, fontWeight: 700, color: T.ink, textAlign: "center", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{who ? <HellooNameB p={who} label={label} size={10.5} /> : label}</span></button>;
  return <div data-testid="social-status-row" style={{ display: "flex", gap: 10, overflowX: "auto", padding: "4px 16px 14px", scrollbarWidth: "none" }}>
    {cell("add", <span style={{ width: 62, height: 62, borderRadius: "50%", background: T.accentSoft, boxShadow: `inset 0 0 0 1.5px ${T.accent}`, display: "flex", alignItems: "center", justifyContent: "center" }}><HlPlus size={26} color={T.accent} /></span>, "Add", onAdd, "social-add")}
    {people.map((g, i) => cell(g.author.accountId + g.author.side, <span style={{ width: 62, height: 62, borderRadius: "50%", background: T.gradButton, padding: 2.5, boxSizing: "border-box", display: "flex" }}><span style={{ flex: 1, borderRadius: "50%", background: HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg, display: "flex", alignItems: "center", justifyContent: "center" }}><SocialFace card={g.author} photos={photos} size={52} /></span></span>, g.mine ? "Your status" : (g.author.handle || g.author.name), () => onOpen(i), "social-status", g.mine ? null : g.author))}
  </div>;
}
// A status, full screen. (15 Dec, the founder) Someone else's: a reply
// box and a heart at the bottom; watching it tells its owner you saw it.
// Yours: "Seen by" (who watched, who liked, what they replied) and
// "Highlight" (keep it on your profile under a name). Typing, or a sheet
// open, holds the status where it is.
var SOCIAL_STATUS_MS = 5000;
// (15 Dec) Opening your own status again: a heart floats up for each like
// since you last looked, like Instagram. When you last looked is kept per
// status on this phone only.
var SOCIAL_HEARTS_KEY = "helloo.status.hearts.v1";
function socialHeartsSeen(id) { try { const all = JSON.parse(localStorage.getItem(SOCIAL_HEARTS_KEY) || "{}"); return all[id] || 0; } catch (e) { return 0; } }
function socialHeartsMark(id) {
  try {
    const all = JSON.parse(localStorage.getItem(SOCIAL_HEARTS_KEY) || "{}");
    all[id] = Date.now();
    // Statuses last a day; keep a week of them at most.
    for (const k of Object.keys(all)) if (Date.now() - all[k] > 7 * 864e5) delete all[k];
    localStorage.setItem(SOCIAL_HEARTS_KEY, JSON.stringify(all));
  } catch (e) { /* private mode: hearts every time, which is harmless */ }
}
function socialNewLikes(viewers, since) { return (viewers || []).filter((v) => v.liked && (!since || (v.likedAt && new Date(v.likedAt).getTime() > since))).length; }
function SocialFloatingHearts({ n, run }) {
  if (!n) return null;
  // A few likes still make a little burst; the chip says the real number.
  const shown = Math.min(Math.max(n * 2, 6), 16);
  return <div key={run} data-testid="social-status-hearts" data-count={n} aria-label={`${n} new ${n === 1 ? "like" : "likes"}`} role="status" style={{ position: "absolute", left: 18, bottom: "calc(70px + env(safe-area-inset-bottom, 0px))", width: 120, height: 340, pointerEvents: "none", zIndex: 3 }}>
    <style>{"@keyframes socialHeartUp{0%{transform:translate(0,0) scale(0.4);opacity:0}12%{transform:translate(0,-20px) scale(1.15);opacity:1}100%{transform:translate(var(--dx),-320px) scale(0.85);opacity:0}}@keyframes socialHeartChip{0%{opacity:0;transform:scale(0.6)}10%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0}}"}</style>
    {Array.from({ length: shown }, (_, i) => { const dx = ((i * 37) % 70) - 30; const size = 26 + ((i * 13) % 14); return <span key={i} style={{ position: "absolute", left: 20 + ((i * 17) % 30), bottom: 0, "--dx": `${dx}px`, opacity: 0, animation: `socialHeartUp ${2.2 + (i % 3) * 0.35}s ease-out ${i * 0.22}s forwards` }}><SxHeart size={size} color="#F43F5E" fill="#F43F5E" style={{ filter: "drop-shadow(0 2px 6px rgba(0,0,0,0.35))" }} /></span>; })}
    <span style={{ position: "absolute", left: 0, bottom: -2, display: "inline-flex", alignItems: "center", gap: 5, padding: "5px 10px", borderRadius: 999, background: "rgba(244,63,94,0.92)", color: "#fff", fontSize: 13, fontWeight: 800, fontFamily: T.fontBody, opacity: 0, animation: "socialHeartChip 3.2s ease forwards" }}><SxHeart size={13} color="#fff" fill="#fff" />+{n}</span>
  </div>;
}
function SocialStatusViewer({ people, start, photos, muted, onMuted, onClose, onProfile, onDelete, onToast, onMessage, extra = null }) {
  useHellooBackLayer(true, onClose);
  const [at, setAt] = useStateH40({ g: start, i: 0 });
  const [typing, setTyping] = useStateH40(false);
  const [text, setText] = useStateH40("");
  const [sending, setSending] = useStateH40(false);
  const [liked, setLiked] = useStateH40({});
  const [seenBy, setSeenBy] = useStateH40({}); // id → { count, likes, replies, viewers }
  const [sheet, setSheet] = useStateH40(""); // "" | "viewers" | "highlight"
  const left = useRefH40(SOCIAL_STATUS_MS);
  const told = useRefH40({});
  const vid = useRefH40(null);
  const g = people[at.g];
  const it = g && g.items[at.i];
  const m = it && (it.media || [])[0];
  const video = m && m.kind === "video";
  const own = Boolean(g && g.mine);
  const canReply = Boolean(g && !g.mine && !g.ownHighlight);
  const paused = typing || Boolean(sheet) || sending;
  const toast = (t) => { if (onToast) onToast(t); };
  const first = g ? String(g.author.handle || g.author.name || "").split(" ")[0] : "";
  const next = () => setAt((a) => { const cur = people[a.g]; if (cur && a.i + 1 < cur.items.length) return { g: a.g, i: a.i + 1 }; if (a.g + 1 < people.length) return { g: a.g + 1, i: 0 }; setTimeout(onClose, 0); return a; });
  const prev = () => setAt((a) => (a.i > 0 ? { g: a.g, i: a.i - 1 } : a.g > 0 ? { g: a.g - 1, i: people[a.g - 1].items.length - 1 } : a));
  useEffectH40(() => { left.current = SOCIAL_STATUS_MS; setText(""); }, [at.g, at.i]);
  // The timer keeps what is left of the five seconds while held.
  useEffectH40(() => {
    if (!it || video || paused) return undefined;
    const began = Date.now();
    const t = setTimeout(next, Math.max(200, left.current));
    return () => { clearTimeout(t); left.current = Math.max(200, left.current - (Date.now() - began)); };
  }, [at.g, at.i, video, paused]);
  useEffectH40(() => { const v = vid.current; if (!v) return; if (paused) v.pause(); else v.play().catch(() => {}); }, [paused]);
  // Watching someone's status tells them, once.
  useEffectH40(() => { if (!it || !canReply || told.current[it.id] || g.author.highlightTitle) return; told.current[it.id] = true; socialApi.storySeen(it.id).catch(() => {}); }, [it && it.id]);
  // Yours: how many have seen it.
  const [hearts, setHearts] = useStateH40({ n: 0, run: 0 });
  const loadSeen = (id, first) => socialApi.storyViewers(id).then((r) => {
    setSeenBy((x) => Object.assign({}, x, { [id]: r }));
    if (first) { const n = socialNewLikes(r.viewers, socialHeartsSeen(id)); socialHeartsMark(id); if (n) setHearts((h) => ({ n, run: h.run + 1 })); }
  }).catch(() => {});
  useEffectH40(() => { setHearts((h) => ({ n: 0, run: h.run })); if (it && own && !seenBy[it.id]) loadSeen(it.id, true); }, [it && it.id]);
  if (!it) return null;
  const isLiked = liked[it.id] !== undefined ? liked[it.id] : Boolean(it.liked);
  const like = () => { const on = !isLiked; setLiked((x) => Object.assign({}, x, { [it.id]: on })); socialApi.like(it.id, on).catch(() => setLiked((x) => Object.assign({}, x, { [it.id]: !on }))); };
  const send = async () => {
    const words = text.trim();
    if (!words || sending) return;
    setSending(true);
    try { await socialApi.comment(it.id, words, []); setText(""); setTyping(false); toast(`Sent to ${first}`); if (typeof document !== "undefined" && document.activeElement) document.activeElement.blur(); }
    catch (e) { toast((e && e.message) || "Couldn't send it."); }
    setSending(false);
  };
  const seen = seenBy[it.id];
  const glass = { borderRadius: 999, border: "1px solid rgba(255,255,255,0.35)", background: "rgba(0,0,0,0.35)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", color: "#fff" };
  return <div data-testid="social-status-viewer" data-paused={paused ? "yes" : "no"} style={{ position: "absolute", inset: 0, zIndex: 60, background: "#000", overflow: "hidden", fontFamily: T.fontBody }}>
    {/* A status is full screen: the app's bottom bar steps aside while it is open. */}
    <style>{"@keyframes socialStatusFill{from{width:0}to{width:100%}}[data-testid=helloo-bottom-bar]{display:none !important}"}</style>
    {video ? <video ref={vid} key={it.id} src={socialMediaSrc(m)} autoPlay playsInline muted={muted} onEnded={next} style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} /> : <img key={it.id} src={socialMediaSrc(m)} alt="" style={{ width: "100%", height: "100%", objectFit: "contain", display: "block" }} />}
    <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0.5) 0%, transparent 18%, transparent 66%, rgba(0,0,0,0.75) 100%)", pointerEvents: "none" }} />
    <button onClick={prev} aria-label="Previous" style={{ position: "absolute", left: 0, top: 90, bottom: 110, width: "32%", border: "none", background: "transparent", cursor: "pointer" }} />
    <button onClick={next} aria-label="Next" data-testid="social-status-next" style={{ position: "absolute", right: 0, top: 90, bottom: 110, width: "68%", border: "none", background: "transparent", cursor: "pointer" }} />
    <div style={{ position: "absolute", left: 10, right: 10, top: "calc(10px + env(safe-area-inset-top, 0px))" }}>
      <div style={{ display: "flex", gap: 4 }}>{g.items.map((x, i) => <span key={x.id} style={{ flex: 1, height: 3, borderRadius: 2, background: "rgba(255,255,255,0.35)", overflow: "hidden" }}><span key={`${at.g}-${at.i}`} style={{ display: "block", height: "100%", background: "#fff", width: i < at.i ? "100%" : 0, animation: i === at.i && !video ? `socialStatusFill ${SOCIAL_STATUS_MS / 1000}s linear forwards` : "none", animationPlayState: paused ? "paused" : "running" }} /></span>)}</div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 10 }}>
        <button onClick={() => onProfile(g.author)} className="v2-tap" style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", gap: 9, border: "none", background: "none", padding: 0, cursor: "pointer", textAlign: "left" }}><SocialFace card={g.author} photos={photos} size={36} /><span style={{ minWidth: 0 }}><SocialName card={g.author} color="#fff" /><span style={{ display: "block", fontSize: 11.5, color: "rgba(255,255,255,0.8)" }}>{g.author.highlightTitle ? <>{g.author.highlightTitle} · {hellooWhen(it.at)}</> : <>{hellooWhen(it.at)} · gone after a day</>}</span></span></button>
        {video ? <button onClick={() => onMuted(!muted)} aria-label={muted ? "Sound on" : "Sound off"} className="v2-tap" style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}>{muted ? <SxMute size={17} color="#fff" /> : <SxSound size={17} color="#fff" />}</button> : null}
        {extra}{own ? <button onClick={() => onDelete(it.id)} aria-label="Remove status" data-testid="social-status-remove" className="v2-tap" style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlTrash size={17} color="#fff" /></button> : null}
        <button onClick={onClose} aria-label="Close" data-testid="social-status-close" className="v2-tap" style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlX size={19} color="#fff" /></button>
      </div>
    </div>
    {it.caption ? <div style={{ position: "absolute", left: 18, right: 18, bottom: `calc(${own || canReply ? 84 : 34}px + env(safe-area-inset-bottom, 0px))`, color: "#fff", fontSize: 15, lineHeight: 1.4, textAlign: "center", whiteSpace: "pre-wrap", overflowWrap: "anywhere", textShadow: "0 1px 6px rgba(0,0,0,0.5)" }}>{it.caption}</div> : null}
    {canReply ? <div data-testid="social-status-reply-bar" style={{ position: "absolute", left: 12, right: 12, bottom: "calc(16px + env(safe-area-inset-bottom, 0px))", display: "flex", alignItems: "center", gap: 10 }}>
      <label style={{ ...glass, flex: 1, minWidth: 0, height: 48, display: "flex", alignItems: "center", padding: "0 6px 0 16px", boxSizing: "border-box" }}>
        <input value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} onFocus={() => setTyping(true)} onBlur={() => { if (!text.trim()) setTyping(false); }} onKeyDown={(e) => { if (e.key === "Enter") send(); }} placeholder={`Reply to ${first}…`} aria-label={`Reply to ${first}`} data-testid="social-status-reply" style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", color: "#fff", fontSize: 15, fontFamily: T.fontBody }} />
        {text.trim() ? <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={send} disabled={sending} aria-label="Send" data-testid="social-status-send" className="v2-tap" style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: T.gradButton, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><HlSend size={17} color="#fff" /></button> : null}
      </label>
      {text.trim() ? null : <button type="button" onClick={like} aria-pressed={isLiked} aria-label={isLiked ? "Unlike" : "Like"} data-testid="social-status-like" className="v2-tap" style={{ width: 48, height: 48, borderRadius: "50%", border: "none", background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><SxHeart size={28} color={isLiked ? "#F43F5E" : "#fff"} fill={isLiked ? "#F43F5E" : "none"} style={{ filter: "drop-shadow(0 1px 4px rgba(0,0,0,0.4))", transition: "transform 0.15s", transform: isLiked ? "scale(1.08)" : "none" }} /></button>}
    </div> : null}
    {own ? <SocialFloatingHearts n={hearts.n} run={hearts.run} /> : null}
    {own ? <div data-testid="social-status-own-bar" style={{ position: "absolute", left: 12, right: 12, bottom: "calc(16px + env(safe-area-inset-bottom, 0px))", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
      <button type="button" onClick={() => { setSheet("viewers"); loadSeen(it.id); }} data-testid="social-status-seen" className="v2-tap" style={{ ...glass, minWidth: 0, height: 44, padding: "0 14px 0 10px", display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontSize: 14, fontWeight: 800, fontFamily: T.fontBody, whiteSpace: "nowrap", overflow: "hidden" }}>
        {seen && seen.viewers && seen.viewers.length ? <span style={{ display: "flex", flexShrink: 0 }}>{seen.viewers.slice(0, 2).map((v, i) => <span key={i} style={{ marginLeft: i ? -8 : 0, borderRadius: "50%", boxShadow: "0 0 0 2px rgba(0,0,0,0.6)", display: "flex" }}><SocialFace card={v.who} photos={photos} size={24} /></span>)}</span> : <HlEye size={18} color="#fff" />}
        <span>{seen ? (seen.count ? `Seen by ${socialCount(seen.count)}` : "No views yet") : "Seen by…"}</span>
        {seen && seen.likes ? <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontWeight: 800 }}><SxHeart size={14} color="#F43F5E" fill="#F43F5E" />{socialCount(seen.likes)}</span> : null}
        {seen && seen.replies ? <span style={{ display: "inline-flex", alignItems: "center", gap: 3, fontWeight: 800 }}><SxComment size={14} color="#fff" />{socialCount(seen.replies)}</span> : null}
      </button>
      <button type="button" onClick={() => setSheet("highlight")} data-testid="social-status-highlight" className="v2-tap" style={{ ...glass, flexShrink: 0, height: 44, padding: "0 14px", display: "flex", alignItems: "center", gap: 7, cursor: "pointer", fontSize: 14, fontWeight: 800, fontFamily: T.fontBody }}><HlStar size={17} color="#fff" />Highlight</button>
    </div> : null}
    {sheet === "viewers" ? <SocialStatusSeenSheet seen={seen} photos={photos} onClose={() => setSheet("")} onProfile={(c) => { setSheet(""); onProfile(c); }} onMessage={onMessage ? (c, draft) => { setSheet(""); onClose(); onMessage(c, draft); } : null} /> : null}
    {sheet === "highlight" ? <SocialAddToHighlight story={it} me={g.author} onClose={() => setSheet("")} onDone={(t) => { setSheet(""); toast(t); }} /> : null}
  </div>;
}

// Yours: who watched this status, newest first, with what they did.
function SocialStatusSeenSheet({ seen, photos, onClose, onProfile, onMessage }) {
  const list = seen && seen.viewers;
  return <HellooSheet title={seen && seen.count ? `Seen by ${socialCount(seen.count)}` : "Seen by"} onClose={onClose} zIndex={70}><div data-testid="social-status-viewers" style={{ fontFamily: T.fontBody }}>
    {seen ? <div style={{ display: "flex", gap: 8, marginBottom: 10 }}>{[[HlEye, seen.count || 0, "views", T.ink], [SxHeart, seen.likes || 0, "likes", "#F43F5E"], [SxComment, seen.replies || 0, "replies", T.accent]].map(([I, n, l, c]) => <span key={l} style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 40, borderRadius: 12, background: T.surfaceAlt, fontSize: 13, fontWeight: 800, color: T.ink }}><I size={16} color={c} fill={l === "likes" && n ? c : "none"} />{socialCount(n)} <span style={{ color: T.inkSoft, fontWeight: 700 }}>{l}</span></span>)}</div> : null}
    {!list ? <div style={{ padding: 20, textAlign: "center", color: T.inkSoft, fontSize: 13 }}>Loading…</div>
      : !list.length ? <div style={{ padding: "18px 10px", textAlign: "center", color: T.inkSoft, fontSize: 13.5, lineHeight: 1.5 }}>Nobody has watched it yet. Everyone who does shows here, only to you.</div>
        : <div style={{ maxHeight: "56vh", overflowY: "auto" }}>{list.map((v, i) => <div key={i} data-testid="social-status-viewer-row" style={{ display: "flex", alignItems: "flex-start", gap: 11, padding: "10px 2px", borderTop: i ? `1px solid ${T.line}` : "none" }}>
          <button type="button" onClick={() => onProfile(v.who)} aria-label="Profile" style={{ border: "none", background: "none", padding: 0, cursor: "pointer", display: "flex", position: "relative", flexShrink: 0 }}><SocialFace card={v.who} photos={photos} size={42} />{v.liked ? <span data-testid="social-status-viewer-liked" aria-label="Liked" style={{ position: "absolute", right: -3, bottom: -3, width: 18, height: 18, borderRadius: "50%", background: HT.cardBg || T.surface, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: "0 1px 3px rgba(0,0,0,0.2)" }}><SxHeart size={11} color="#F43F5E" fill="#F43F5E" /></span> : null}</button>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: "flex", alignItems: "baseline", gap: 6 }}><b style={{ fontSize: 14, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.who.handle || v.who.name}</b><span style={{ fontSize: 12, color: T.inkFaint, whiteSpace: "nowrap" }}>{socialAgo(v.at)}</span></span>
            {v.replies.map((r, j) => <span key={j} data-testid="social-status-viewer-reply" style={{ display: "block", marginTop: 4, padding: "7px 11px", borderRadius: "4px 14px 14px 14px", background: T.surfaceAlt, fontSize: 13.5, color: T.ink, lineHeight: 1.4, overflowWrap: "anywhere", width: "fit-content", maxWidth: "100%" }}>{r.text}</span>)}
          </span>
          {onMessage && v.who.side !== "shop" ? <button type="button" onClick={() => onMessage(v.who, "")} aria-label={`Message ${v.who.handle || v.who.name}`} data-testid="social-status-viewer-message" className="v2-tap" style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: v.replies.length ? T.accentSoft : "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><HlChat size={18} color={T.accent} /></button> : null}
        </div>)}</div>}
    <div style={{ fontSize: 11.5, color: T.inkFaint, lineHeight: 1.45, marginTop: 10, textAlign: "center" }}>Only you see who watched, liked and replied.</div>
  </div></HellooSheet>;
}

// Yours: keep this status on your profile, in a highlight you have or a
// new one with its own name.
function SocialAddToHighlight({ story, me, onClose, onDone }) {
  const [list, setList] = useStateH40(null);
  const [name, setName] = useStateH40("");
  const [busy, setBusy] = useStateH40("");
  const [err, setErr] = useStateH40("");
  useEffectH40(() => { socialApi.highlights(me.gloobalId, me.side).then((r) => setList(r.highlights || [])).catch(() => setList([])); }, []);
  const into = async (h) => { if (busy) return; setBusy(h.id); setErr(""); try { await socialApi.addToHighlight(h.id, story.id); onDone(`Added to ${h.title || "Highlights"}`); } catch (e) { setErr((e && e.message) || "Couldn't add it."); setBusy(""); } };
  const make = async () => { const t = name.trim(); if (!t || busy) return; setBusy("new"); setErr(""); try { await socialApi.addHighlight(t, [story.id]); onDone(`Highlight "${t}" is on your profile`); } catch (e) { setErr((e && e.message) || "Couldn't save."); setBusy(""); } };
  const m = (story.media || [])[0];
  return <HellooSheet title="Add to highlight" onClose={onClose} zIndex={70}><div data-testid="social-add-highlight" style={{ fontFamily: T.fontBody }}>
    <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
      <span style={{ width: 52, height: 52, borderRadius: "50%", overflow: "hidden", flexShrink: 0, background: "#000", boxShadow: `0 0 0 2px ${T.accent}` }}>{m ? (m.kind === "video" ? <video src={socialMediaSrc(m)} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <img src={socialMediaSrc(m)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />) : null}</span>
      <input value={name} onChange={(e) => setName(e.target.value.slice(0, 24))} onKeyDown={(e) => { if (e.key === "Enter") make(); }} placeholder="New highlight name (e.g. Travel)" aria-label="New highlight name" data-testid="social-add-highlight-name" style={{ flex: 1, minWidth: 0, height: 46, borderRadius: 14, border: `1.5px solid ${T.line}`, padding: "0 14px", fontSize: 15, fontWeight: 700, color: T.ink, background: HT.cardBg || T.surface, outline: "none", fontFamily: T.fontBody, boxSizing: "border-box" }} />
    </div>
    <div style={{ display: "flex", marginTop: 10 }}><span data-testid="social-add-highlight-new" style={{ display: "flex", flex: 1 }}><HellooPrimary disabled={!name.trim() || Boolean(busy)} onClick={make}>{busy === "new" ? "Saving…" : name.trim() ? `Make "${name.trim()}"` : "Name a new highlight"}</HellooPrimary></span></div>
    {list && list.length ? <>
      <div style={{ fontSize: 12, fontWeight: 800, color: T.inkSoft, letterSpacing: 0.4, textTransform: "uppercase", margin: "16px 2px 8px" }}>Or add it to</div>
      <div style={{ display: "flex", gap: 14, overflowX: "auto", scrollbarWidth: "none", paddingBottom: 4 }}>{list.map((h) => <button key={h.id} type="button" onClick={() => into(h)} disabled={Boolean(busy)} data-testid="social-add-highlight-to" className="v2-tap" style={{ flexShrink: 0, width: 70, border: "none", background: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, fontFamily: T.fontBody, opacity: busy && busy !== h.id ? 0.5 : 1 }}><span style={{ width: 62, height: 62, borderRadius: "50%", overflow: "hidden", background: T.surfaceAlt, boxShadow: `0 0 0 2px ${T.line}` }}>{h.cover ? (h.cover.kind === "video" ? <video src={socialMediaSrc(h.cover)} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <img src={socialMediaSrc(h.cover)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />) : null}</span><span style={{ maxWidth: "100%", fontSize: 12, fontWeight: 700, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{busy === h.id ? "Adding…" : h.title || "Highlights"}</span></button>)}</div>
    </> : null}
    {err ? <div role="alert" style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: T.negative }}>{err}</div> : null}
  </div></HellooSheet>;
}
// Share a post. In Helloo: pick the chats, and each gets a card that opens
// the post (only for them, signed in). Outside: a sealed note with no
// picture and no link into the post.
function SocialShareSheet({ post, chats, photos, onClose, onToast }) {
  // Shared with a person, a post lands in their Saved › Shared with me —
  // not in the chat — so they watch it when they choose. Only people (not
  // shops or groups), and only those who saved you or follow you.
  const [picked, setPicked] = useStateH40([]);
  const [q, setQ] = useStateH40("");
  const [busy, setBusy] = useStateH40(false);
  const [can, setCan] = useStateH40(null); // Set of accountIds, null while asking
  const text = "Sealed on GLOOBAL · a post for you. Open Helloo to see it.";
  const nameOf = (c) => c.savedName || c.person.handle || c.person.name || "";
  const people = [];
  for (const c of chats || []) if (c.person && c.person.accountId && !c.group && !c.person.handle && !people.some((x) => x.person.accountId === c.person.accountId)) people.push(c);
  useEffectH40(() => { let live = true; if (!people.length) { setCan(new Set()); return undefined; } socialApi.shareCan(people.map((c) => c.person.accountId)).then((r) => { if (live) setCan(new Set(r.ok || [])); }).catch(() => { if (live) setCan(new Set(people.map((c) => c.person.accountId))); }); return () => { live = false; }; }, []);
  const okFor = (c) => !can || can.has(c.person.accountId);
  const list = people.filter((c) => !q.trim() || nameOf(c).toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => Number(okFor(b)) - Number(okFor(a)));
  const flip = (c) => { if (!okFor(c)) { onToast(`${nameOf(c).split(" ")[0]} hasn't saved or followed you yet`); return; } const id = c.person.accountId; setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 10 ? p : [...p, id])); };
  const send = async () => {
    if (!picked.length || busy) return;
    setBusy(true);
    try {
      const r = await socialApi.share(post.id, picked);
      const sent = (r.sent || []).length;
      onToast(sent ? `Shared with ${sent} ${sent === 1 ? "person" : "people"} · in their Saved` : "They haven't saved or followed you yet.");
      if (sent) onClose();
    } catch (e) { onToast((e && e.message) || "Couldn't share it right now."); }
    setBusy(false);
  };
  const outside = async () => { try { if (navigator.share) await navigator.share({ title: "GLOOBAL", text, url: HELLOO_SITE }); else { await navigator.clipboard.writeText(`${text} ${HELLOO_SITE}`); onToast("Copied to share"); } } catch (e) { /* closed */ } };
  const copy = async () => { try { await navigator.clipboard.writeText(`${text} ${HELLOO_SITE}`); onToast("Copied"); } catch (e) { onToast("Couldn't copy"); } };
  const opt = (Icon, label, fn, testid) => <button onClick={fn} data-testid={testid} className="v2-tap" style={{ flex: 1, minWidth: 0, height: 46, borderRadius: 14, border: "none", background: T.surfaceAlt, color: T.ink, display: "flex", alignItems: "center", justifyContent: "center", gap: 7, fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, whiteSpace: "nowrap" }}><Icon size={16} />{label}</button>;
  return <HellooSheet title="Share" onClose={onClose} zIndex={70}><div data-testid="social-share" style={{ fontFamily: T.fontBody }}>
    <div data-testid="social-share-note" style={{ display: "flex", alignItems: "center", gap: 9, padding: "9px 12px", borderRadius: 14, background: T.accentSoft, color: T.ink, fontSize: 12.5, lineHeight: 1.4, marginBottom: 10 }}><SxSaved size={18} color={T.accent} style={{ flexShrink: 0 }} /><span>It lands in their <b>Saved › Shared with me</b>, not in the chat. They watch it when they like.</span></div>
    {people.length ? <>
      <label style={{ display: "flex", alignItems: "center", gap: 8, background: T.surface, border: `1px solid ${T.line}`, borderRadius: 999, padding: "9px 14px" }}><HlSearch size={16} color={T.inkFaint} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Share with…" style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "none", fontSize: 14, color: T.ink, fontFamily: T.fontBody }} /></label>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 6, marginTop: 12, maxHeight: 230, overflowY: "auto" }}>{list.map((c) => { const id = c.person.accountId; const on = picked.includes(id); const ok = okFor(c); return <button key={id} onClick={() => flip(c)} aria-pressed={on} aria-disabled={!ok} data-testid="social-share-chat" data-ok={ok ? "yes" : "no"} className="v2-tap" style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, padding: "6px 2px", border: "none", background: "none", cursor: "pointer", fontFamily: T.fontBody, minWidth: 0, opacity: ok ? 1 : 0.38 }}><span style={{ position: "relative", display: "inline-flex", borderRadius: "50%", boxShadow: on ? `0 0 0 3px ${T.accent}` : "none" }}><HellooAvatar person={c.person} size={50} flag={false} />{on ? <span style={{ position: "absolute", right: -3, bottom: -3, width: 20, height: 20, borderRadius: "50%", background: T.accent, border: `2px solid ${T.bg}`, display: "flex", alignItems: "center", justifyContent: "center" }}><HlCheck size={11} color="#fff" strokeWidth={3} /></span> : null}</span><span style={{ maxWidth: "100%", fontSize: 11.5, fontWeight: 700, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{nameOf(c).split(" ")[0]}</span></button>; })}</div>
      {!list.length ? <div style={{ padding: "14px 0", textAlign: "center", fontSize: 13, color: T.inkSoft }}>Nobody by that name.</div> : null}
      {can && people.some((c) => !okFor(c)) ? <div style={{ fontSize: 11.5, color: T.inkFaint, lineHeight: 1.4, marginTop: 8 }}>Greyed out: they haven't saved you as a contact or followed you yet.</div> : null}
      <span data-testid="social-share-send" style={{ display: "flex", marginTop: 12 }}><HellooPrimary onClick={send} disabled={!picked.length || busy}>{busy ? "Sharing…" : picked.length ? `Share with ${picked.length}` : "Pick who to share it with"}</HellooPrimary></span>
    </> : <div style={{ padding: "6px 2px 4px", fontSize: 13, color: T.inkSoft, lineHeight: 1.45 }}>Start a chat with someone and you can share posts with them here.</div>}
    <div style={{ display: "flex", gap: 8, marginTop: 12 }}>{opt(HlSend, "Outside Helloo", outside, "social-share-outside")}{opt(HlCopy, "Copy note", copy, "social-share-copy")}</div>
    <div style={{ fontSize: 11.5, color: T.inkFaint, lineHeight: 1.45, marginTop: 8, textAlign: "center" }}>Outside Helloo only a note goes — never the picture or a link into the post.</div>
  </div></HellooSheet>;
}

// One button for every name: Follow, Follow back (they follow you) or
// Following (tap to unfollow, after a yes).
function SocialFollowButton({ card, act, kind = "pill", testid = "social-follow" }) {
  if (!card || !card.accountId) return null;
  const following = act.isFollowing(card); const back = !following && act.followsMe(card);
  const label = following ? "Following" : back ? "Follow back" : "Follow";
  const go = (e) => { if (e) e.stopPropagation(); if (following) act.askUnfollow(card); else act.follow(card, true); };
  const common = { onClick: go, "data-testid": testid, "data-state": following ? "following" : back ? "back" : "follow", "aria-pressed": following, className: "v2-tap" };
  if (kind === "link") return <button {...common} style={{ flexShrink: 0, border: "none", background: "none", color: T.accent, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, padding: "6px 2px", whiteSpace: "nowrap" }}>{label}</button>;
  if (kind === "glass") return <button {...common} style={{ flexShrink: 0, height: 28, padding: "0 12px", borderRadius: 999, border: "1.5px solid rgba(255,255,255,0.85)", background: following ? "rgba(255,255,255,0.18)" : "transparent", color: "#fff", fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, whiteSpace: "nowrap", textShadow: "0 1px 4px rgba(0,0,0,0.5)" }}>{label}</button>;
  if (kind === "wide") return <button {...common} style={{ flex: 1, minWidth: 0, height: 44, padding: "0 12px", borderRadius: 14, border: following ? `1px solid ${T.line}` : "none", background: following ? T.surface : T.gradButton, color: following ? T.ink : (HT.onAccent || "#fff"), fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", display: "flex", alignItems: "center", justifyContent: "center", gap: 6, boxShadow: following ? "none" : HT.shadowBtn || "none" }}>{following ? <HlCheck size={16} color={T.ink} style={{ flexShrink: 0 }} /> : null}{label}</button>;
  return <button {...common} style={{ flexShrink: 0, height: 32, padding: "0 14px", borderRadius: 10, border: following ? `1px solid ${T.line}` : "none", background: following ? "none" : T.accent, color: following ? T.ink : (HT.onAccent || "#fff"), fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, whiteSpace: "nowrap" }}>{label}</button>;
}

// Followers and Following: two lists behind the counts on a profile.
function SocialPeopleList({ of, which, onWhich, photos, act, onBack }) {
  const [data, setData] = useStateH40({});
  const [err, setErr] = useStateH40("");
  useEffectH40(() => { let live = true; if (data[which]) return undefined; setErr(""); socialApi.people(of.gloobalId, which, of.side).then((r) => { if (live) setData((d) => Object.assign({}, d, { [which]: r.people || [] })); }).catch((e) => { if (live) setErr((e && e.message) || "Couldn't load."); }); return () => { live = false; }; }, [which, of.gloobalId]);
  const list = data[which];
  const tab = (k, label, n) => <button key={k} onClick={() => onWhich(k)} data-testid={`social-people-tab-${k}`} aria-pressed={which === k} className="v2-tap" style={{ flex: 1, height: 40, border: "none", borderBottom: `2.5px solid ${which === k ? T.ink : "transparent"}`, background: "none", color: which === k ? T.ink : T.inkSoft, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{typeof n === "number" ? `${socialCount(n)} ` : ""}{label}</button>;
  return <div data-testid="social-people" style={{ position: "absolute", inset: 0, zIndex: 45, background: HT.screenBg || T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody }}>
    <HellooTop left={<HellooRoundButton Icon={HlBack} label="Back" onClick={onBack} size={38} />} title={<SocialName card={of} size={17} />} />
    <div style={{ display: "flex", padding: "0 16px", borderBottom: `1px solid ${T.line}`, flexShrink: 0 }}>{tab("followers", "followers", of.followers)}{tab("following", "following", of.following)}</div>
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "10px 16px 30px" }}>
      {err ? <SocialNote title="Couldn't load" text={err} /> : !list ? <SocialNote title="Loading…" /> : !list.length ? <SocialNote title={which === "followers" ? "No followers yet" : "Not following anyone yet"} text={which === "followers" ? "People who follow this profile show here." : "People this profile follows show here."} /> : <HellooCard>{list.map((c, i) => <SocialPersonRow key={c.accountId + c.side} card={c} photos={photos} first={i === 0} act={{ ...act, profile: (card) => { onBack(); act.profile(card); } }} />)}</HellooCard>}
    </div>
  </div>;
}

function SocialPersonRow({ card, photos, first, act }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderTop: first ? "none" : `1px solid ${T.line}` }}><button onClick={() => act.profile(card)} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, border: "none", background: "none", padding: 0, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><SocialFace card={card} photos={photos} size={42} /><span style={{ flex: 1, minWidth: 0 }}><SocialName card={card} /><span style={{ display: "block", fontSize: 12, color: T.inkSoft }}>{card.side === "shop" ? "Shop" : "Person"}</span></span></button>{card.isMe ? null : <SocialFollowButton card={card} act={act} />}</div>;
}

// ── A profile ───────────────────────────────────────────────────────────
// Highlights: a row of your kept statuses under the profile, like albums.
// Yours: + New, pick from all your statuses (even old ones), give it a name.
function SocialHighlights({ p, card, photos, act }) {
  const [list, setList] = useStateH40(null);
  const [view, setView] = useStateH40(null); // { title, items, mine, id }
  const [making, setMaking] = useStateH40(false);
  const [muted, setMuted] = useStateH40(true);
  const load = useCallbackH40(() => { socialApi.highlights(p.gloobalId, p.side).then((r) => setList(r.highlights || [])).catch(() => setList([])); }, [p.gloobalId, p.side]);
  useEffectH40(() => { load(); }, [load]);
  const open = (h) => socialApi.highlight(h.id).then((r) => { if ((r.stories || []).length) setView({ id: h.id, title: h.title, items: r.stories, mine: r.highlight && r.highlight.mine }); }).catch((e) => act.toast && act.toast((e && e.message) || "Couldn't open it."));
  if (!list || (!list.length && !p.isMe)) return null;
  const ring = (child, on) => <span style={{ width: 68, height: 68, borderRadius: "50%", padding: 3, boxSizing: "border-box", background: on ? `conic-gradient(${T.accent}, #DB2777, #F59E0B, ${T.accent})` : T.line, display: "flex", flexShrink: 0 }}><span style={{ flex: 1, borderRadius: "50%", padding: 2, background: HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg, display: "flex" }}><span style={{ flex: 1, borderRadius: "50%", overflow: "hidden", background: T.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center" }}>{child}</span></span></span>;
  return <>
    <div data-testid="social-highlights" style={{ display: "flex", gap: 14, overflowX: "auto", scrollbarWidth: "none", padding: "14px 18px 2px" }}>
      {p.isMe ? <button type="button" onClick={() => setMaking(true)} data-testid="social-highlight-new" className="v2-tap" style={{ flexShrink: 0, width: 70, border: "none", background: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, fontFamily: T.fontBody }}><span style={{ width: 68, height: 68, borderRadius: "50%", border: `2px dashed ${T.inkFaint}`, boxSizing: "border-box", display: "flex", alignItems: "center", justifyContent: "center" }}><HlPlus size={24} color={T.ink} /></span><span style={{ fontSize: 12, fontWeight: 700, color: T.ink }}>New</span></button> : null}
      {list.map((h) => <button key={h.id} type="button" onClick={() => open(h)} data-testid="social-highlight" className="v2-tap" style={{ flexShrink: 0, width: 70, border: "none", background: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, fontFamily: T.fontBody }}>{ring(h.cover ? (h.cover.kind === "video" ? <video src={socialMediaSrc(h.cover)} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <img src={socialMediaSrc(h.cover)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />) : <SxStory size={22} color={T.inkSoft} />, true)}<span style={{ maxWidth: "100%", fontSize: 12, fontWeight: 700, color: T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{h.title}</span></button>)}
    </div>
    {view ? <SocialStatusViewer people={[{ author: Object.assign({}, card, { highlightTitle: view.title }), items: view.items, mine: false, ownHighlight: Boolean(view.mine) }]} start={0} photos={photos} muted={muted} onMuted={setMuted} onToast={act.toast} onClose={() => setView(null)} onProfile={() => setView(null)} onDelete={() => {}} extra={view.mine ? <button onClick={() => { const id = view.id; setView(null); socialApi.dropHighlight(id).then(() => { load(); act.toast && act.toast("Highlight removed"); }).catch(() => {}); }} aria-label="Remove highlight" data-testid="social-highlight-remove" className="v2-tap" style={{ width: 38, height: 38, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlTrash size={17} color="#fff" /></button> : null} /> : null}
    {making ? <SocialHighlightMaker onClose={() => setMaking(false)} onMade={() => { setMaking(false); load(); act.toast && act.toast("Highlight added"); }} /> : null}
  </>;
}
function SocialHighlightMaker({ onClose, onMade }) {
  const [all, setAll] = useStateH40(null);
  const [picked, setPicked] = useStateH40([]);
  const [title, setTitle] = useStateH40("");
  const [busy, setBusy] = useStateH40(false);
  const [err, setErr] = useStateH40("");
  useEffectH40(() => { socialApi.archive().then((r) => setAll(r.stories || [])).catch((e) => { setAll([]); setErr((e && e.message) || "Couldn't load your statuses."); }); }, []);
  const save = async () => { if (!picked.length || busy) return; setBusy(true); setErr(""); try { await socialApi.addHighlight(title.trim() || "Highlights", picked); onMade(); } catch (e) { setErr((e && e.message) || "Couldn't save."); setBusy(false); } };
  const day = (d) => { try { return new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short" }); } catch (e) { return ""; } };
  return <HellooSheet title="New highlight" onClose={onClose}>
    <input value={title} onChange={(e) => setTitle(e.target.value.slice(0, 24))} placeholder="Name it (e.g. Travel)" aria-label="Highlight name" data-testid="social-highlight-title" style={{ width: "100%", boxSizing: "border-box", height: 46, borderRadius: 14, border: `1.5px solid ${T.line}`, padding: "0 14px", fontSize: 15, fontWeight: 700, color: T.ink, background: HT.cardBg || T.surface, outline: "none", fontFamily: T.fontBody }} />
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "14px 2px 8px" }}><span style={{ fontSize: 12, fontWeight: 800, color: T.inkSoft, letterSpacing: 0.4, textTransform: "uppercase" }}>Your statuses</span><span style={{ fontSize: 12, fontWeight: 800, color: picked.length ? T.accent : T.inkFaint }}>{picked.length} picked</span></div>
    {all === null ? <div style={{ padding: 20, textAlign: "center", color: T.inkSoft, fontSize: 13 }}>Loading…</div> : !all.length ? <div style={{ padding: "18px 10px", textAlign: "center", color: T.inkSoft, fontSize: 13.5, lineHeight: 1.5 }}>Share a status first. Every status you share stays here for you, even after 24 hours, so you can keep the best ones.</div>
      : <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6, maxHeight: 320, overflowY: "auto" }}>{all.map((x) => { const m = (x.media || [])[0]; const n = picked.indexOf(x.id); const on = n >= 0; return <button key={x.id} type="button" onClick={() => setPicked((ps) => (on ? ps.filter((y) => y !== x.id) : [...ps, x.id].slice(0, 100)))} aria-pressed={on} data-testid="social-highlight-pick" className="v2-tap" style={{ position: "relative", aspectRatio: "9 / 14", borderRadius: 12, overflow: "hidden", border: "none", padding: 0, cursor: "pointer", background: "#000", outline: on ? `3px solid ${T.accent}` : "none", outlineOffset: -3 }}>{m ? (m.kind === "video" ? <video src={socialMediaSrc(m)} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <img src={socialMediaSrc(m)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />) : null}<span style={{ position: "absolute", left: 6, bottom: 5, fontSize: 11, fontWeight: 800, color: "#fff", textShadow: "0 1px 3px rgba(0,0,0,0.6)" }}>{day(x.at || x.createdAt)}</span><span style={{ position: "absolute", right: 6, top: 6, width: 22, height: 22, borderRadius: "50%", background: on ? T.accent : "rgba(0,0,0,0.3)", border: "2px solid #fff", boxSizing: "border-box", color: "#fff", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{on ? n + 1 : ""}</span></button>; })}</div>}
    {err ? <div role="alert" style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: T.negative }}>{err}</div> : null}
    <div style={{ display: "flex", marginTop: 14 }}><span data-testid="social-highlight-save" style={{ display: "flex", flex: 1 }}><HellooPrimary disabled={!picked.length || busy} onClick={save}>{busy ? "Saving…" : "Add to profile"}</HellooPrimary></span></div>
  </HellooSheet>;
}

// Edit your social profile: cover, picture, and a few words about you.
// Yourself: the picture is your live GLOOBAL face (changed in GLOOBAL, with
// the camera check). A shop: its logo, from the gallery.
function SocialProfileEditor({ p, card, photos, onClose, onSaved, onPhoto, onToast }) {
  const shop = p.side === "shop";
  const [bio, setBio] = useStateH40(p.bio || "");
  const [cover, setCover] = useStateH40(p.cover ? { preview: "", id: p.cover.id } : null);
  const savedCover = useSocialFaceSrc(p.cover);
  const [logo, setLogo] = useStateH40(null); // new data URL
  // A person's own Social picture: undefined = unchanged, null = back to the
  // GLOOBAL face, { preview, file } = a new one from the gallery.
  const [pic, setPic] = useStateH40(undefined);
  const picIn = useRefH40(null);
  const pickPic = (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; if (!/^image\//.test(f.type)) { setErr("Pick a photo for your picture."); return; } setErr(""); setPic({ preview: URL.createObjectURL(f), file: f }); };
  const [busy, setBusy] = useStateH40("");
  const [err, setErr] = useStateH40("");
  const coverIn = useRefH40(null); const logoIn = useRefH40(null);
  const hue = hellooHue(card.accountId || card.name || "");
  const pickCover = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; if (!/^image\//.test(f.type)) { setErr("Pick a photo for the cover."); return; } setErr(""); setCover({ preview: URL.createObjectURL(f), file: f }); };
  const pickLogo = async (e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; if (!f) return; try { const raw = await socialShrinkPhoto(f); const fit = typeof fitProfilePhotoForUpload === "function" ? await fitProfilePhotoForUpload(raw) : raw; setLogo(fit); setErr(""); } catch (x) { setErr("Couldn't read that picture."); } };
  const left = 150 - [...bio].length;
  const changed = pic !== undefined || bio !== (p.bio || "") || Boolean(logo) || (cover ? cover.file || (!p.cover) : Boolean(p.cover));
  const save = async () => {
    if (busy || left < 0) return;
    setErr("");
    try {
      const body = {};
      if (bio !== (p.bio || "")) body.bio = bio;
      if (cover && cover.file) { setBusy("Sending the cover…"); const data = await socialShrinkPhoto(cover.file); const r = await socialApi.upload(data); body.cover = r.id; socialFaceCache.set(String(r.id), data); }
      else if (!cover && p.cover) body.cover = null;
      if (logo) body.photo = logo;
      if (pic && pic.file) { setBusy("Sending your picture…"); const data = await socialShrinkPhoto(pic.file); const r = await socialApi.upload(data); body.picture = r.id; socialFaceCache.set(String(r.id), data); }
      else if (pic === null) body.picture = null;
      setBusy("Saving…");
      const r = Object.keys(body).length ? await socialApi.editProfile(body) : {};
      if (logo && onPhoto) onPhoto(logo);
      onSaved(Object.assign({}, r.bio !== undefined ? { bio: r.bio } : {}, r.cover !== undefined ? { cover: r.cover } : {}, pic !== undefined ? { picture: r.picture || undefined } : {}));
      onToast && onToast("Profile saved");
      onClose();
    } catch (x) { setErr((x && x.message) || "Couldn't save. Try again."); }
    setBusy("");
  };
  const lbl = (t, right) => <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "16px 2px 7px" }}><span style={{ fontSize: 12, fontWeight: 800, color: T.inkSoft, letterSpacing: 0.4, textTransform: "uppercase" }}>{t}</span>{right}</div>;
  return <HellooSheet title="Edit profile" onClose={onClose}>
    <input ref={coverIn} type="file" accept="image/*" onChange={pickCover} style={{ display: "none" }} data-testid="social-edit-cover-file" />
    <input ref={picIn} type="file" accept="image/*" onChange={pickPic} style={{ display: "none" }} data-testid="social-edit-picture-file" />
    {/* Pictures show only after "Confirm it's you" (good for 5 minutes). */}
    <GloobalSealedGate onSetup={() => { try { window.open("https://gloobalv3.netlify.app/", "_blank", "noopener"); } catch (e) { /* fine */ } }} />
    <input ref={logoIn} type="file" accept="image/*" onChange={pickLogo} style={{ display: "none" }} data-testid="social-edit-logo-file" />
    <div data-testid="social-edit" style={{ position: "relative" }}>
      <button type="button" onClick={() => coverIn.current && coverIn.current.click()} data-testid="social-edit-cover" aria-label="Change cover photo" className="v2-tap" style={{ position: "relative", width: "100%", height: 120, borderRadius: 20, border: "none", padding: 0, ...HELLOO_SMOOTH_CLIP, cursor: "pointer", background: cover ? `center / cover no-repeat url(${cover.preview || savedCover})` : `linear-gradient(135deg, ${hue}99 0%, ${hue} 60%, ${hue}CC 100%)`, display: "block" }}>
        <span style={{ position: "absolute", right: 10, bottom: 10, display: "inline-flex", alignItems: "center", gap: 6, padding: "7px 12px", borderRadius: 999, background: "rgba(0,0,0,0.45)", color: "#fff", fontSize: 12.5, fontWeight: 800 }}><HlCamera size={15} color="#fff" />{cover ? "Change cover" : "Add cover"}</span>
      </button>
      {cover ? <button type="button" onClick={() => setCover(null)} aria-label="Remove cover" className="v2-tap" style={{ position: "absolute", right: 10, top: 10, width: 32, height: 32, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlX size={16} color="#fff" /></button> : null}
      <div style={{ display: "flex", alignItems: "flex-end", gap: 12, padding: "0 12px", marginTop: -34 }}>
        <span style={{ position: "relative", padding: 4, borderRadius: "50%", background: HT.cardBg || T.surface, display: "flex" }}>
          {logo || (pic && pic.preview) ? <img src={logo || pic.preview} alt="" style={{ width: 72, height: 72, borderRadius: "50%", objectFit: "cover" }} /> : <SocialFace card={pic === null ? Object.assign({}, card, { picture: null }) : card} photos={photos} size={72} />}
          {!shop ? <button type="button" onClick={() => picIn.current && picIn.current.click()} data-testid="social-edit-picture" aria-label="Change your picture" className="v2-tap" style={{ position: "absolute", right: 0, bottom: 0, width: 28, height: 28, borderRadius: "50%", border: `2px solid ${HT.cardBg || T.surface}`, background: T.gradButton, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}><HlCamera size={14} color={HT.onAccent || "#fff"} /></button> : null}
          {shop ? <button type="button" onClick={() => logoIn.current && logoIn.current.click()} data-testid="social-edit-logo" aria-label="Change shop logo" className="v2-tap" style={{ position: "absolute", right: 0, bottom: 0, width: 28, height: 28, borderRadius: "50%", border: `2px solid ${HT.cardBg || T.surface}`, background: T.gradButton, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}><HlCamera size={14} color={HT.onAccent || "#fff"} /></button> : null}
        </span>
        <span style={{ flex: 1, minWidth: 0, alignSelf: "flex-start", paddingTop: 42, paddingBottom: 2, fontSize: 12, color: T.inkSoft, lineHeight: 1.4 }}>{shop ? "Tap the camera to change the shop's logo." : <>For Soocial only, from your gallery.{(pic === undefined ? card.picture : pic) ? <><br /><button type="button" onClick={() => setPic(null)} data-testid="social-edit-picture-remove" style={{ border: "none", background: "none", padding: 0, color: T.accent, fontWeight: 800, fontSize: 12, cursor: "pointer", fontFamily: T.fontBody }}>Use my GLOOBAL face</button></> : null}</>}</span>
      </div>
    </div>
    {lbl("About you", <span style={{ fontSize: 12, fontWeight: 800, color: left < 0 ? T.negative : left < 20 ? "#D97706" : T.inkFaint }}>{left}</span>)}
    <textarea value={bio} onChange={(e) => setBio(e.target.value)} rows={3} maxLength={200} placeholder={shop ? "What you sell, where, and when you're open" : "A few words about you"} aria-label="About you" data-testid="social-edit-bio" style={{ width: "100%", boxSizing: "border-box", resize: "none", borderRadius: 16, border: `1.5px solid ${T.line}`, padding: "12px 14px", fontSize: 15, lineHeight: 1.45, color: T.ink, background: HT.cardBg || T.surface, outline: "none", fontFamily: T.fontBody }} />
    <div style={{ fontSize: 11.5, color: T.inkFaint, margin: "6px 2px 0" }}>No links: people message you on Helloo.</div>
    {err ? <div role="alert" style={{ marginTop: 10, fontSize: 13, fontWeight: 700, color: T.negative }}>{err}</div> : null}
    <div style={{ display: "flex", marginTop: 16 }}><span data-testid="social-edit-save" style={{ display: "flex", flex: 1 }}><HellooPrimary disabled={!changed || Boolean(busy) || left < 0} onClick={save}>{busy || "Save"}</HellooPrimary></span></div>
  </HellooSheet>;
}

function SocialProfile({ state, me, photos, act, onBack, onOpen, onMessage, onCall, onShop, onCompose, onEdited, onPhoto }) {
  // Work: a full screen over the profile (find, edit, post), and a count
  // that makes the Work tab load again after a change there.
  const [workOpen, setWorkOpen] = useStateH40("");
  const [workTick, setWorkTick] = useStateH40(0);
  const [editing, setEditing] = useStateH40(false);
  useHellooBackLayer(Boolean(workOpen), () => setWorkOpen(""));
  const [tab, setTab] = useStateH40("posts");
  const p = state.profile;
  const card = p || state.card;
  const coverSrc = useSocialFaceSrc(p && p.cover);
  const hue = hellooHue(card.accountId || card.name || "");
  const [people, setPeople] = useStateH40("");
  useHellooBackLayer(Boolean(people), () => setPeople(""));
  const stat = (n, l, fn) => { const Tag = fn ? "button" : "span"; return <Tag onClick={fn} data-testid={fn ? `social-stat-${l}` : undefined} className={fn ? "v2-tap" : undefined} style={{ flex: 1, textAlign: "center", minWidth: 0, border: "none", background: "none", padding: 0, cursor: fn ? "pointer" : "default", fontFamily: T.fontBody }}><span style={{ display: "block", fontSize: 18, fontWeight: 800, color: T.ink }}>{socialCount(n)}</span><span style={{ display: "block", fontSize: 11.5, color: T.inkSoft }}>{l}</span></Tag>; };
  const fmt = (x) => x.format || (x.media[0] && x.media[0].kind === "video" ? "video" : "post");
  const grid = (state.grid || []).filter((x) => tab === "posts" || (tab === "reels" ? fmt(x) === "reel" : tab === "videos" ? fmt(x) === "video" : true));
  // Message, Call and Tip: icons only, each in its own colour. Tip only on
  // a shop or creator's page (14 Dec, the founder): a person's own profile
  // is the personal side, where nobody is tipped.
  const icon = (Icon, label, fn, color) => <button key={label} onClick={fn} aria-label={label} title={label} data-testid={`social-profile-${label.toLowerCase()}`} className="v2-tap" style={{ width: 48, height: 44, flexShrink: 0, borderRadius: 14, border: "none", background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0 }}><Icon size={21} color={T.ink} strokeWidth={1.9} /></button>;
  const btn = (Icon, label, fn, primary) => <button onClick={fn} className="v2-tap" style={{ flex: primary ? 1.4 : 1, minWidth: 0, height: 44, borderRadius: 14, border: "none", background: primary ? T.gradButton : (HT.cardBg || T.surface), boxShadow: primary ? "none" : (HT.cardShadow ?? T.shadowCard), color: primary ? (HT.onAccent || "#fff") : T.ink, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, whiteSpace: "nowrap" }}>{Icon ? <Icon size={16} color={primary ? (HT.onAccent || "#fff") : T.accent} /> : null}{label}</button>;
  return <><div data-testid="social-profile" style={{ position: "absolute", inset: 0, zIndex: 40, background: HT.screenBg || T.bg, overflowY: "auto", fontFamily: T.fontBody }}>
    <div style={{ paddingTop: "env(safe-area-inset-top, 0px)" }}><GloobalSealedGate onSetup={() => { try { window.open("https://gloobalv3.netlify.app/", "_blank", "noopener"); } catch (e) { /* fine */ } }} /></div>
    <div data-testid="social-cover" style={{ position: "relative", height: 150, margin: "calc(8px + env(safe-area-inset-top, 0px)) 8px 0", background: p && p.cover ? `${hue} center / cover no-repeat url(${coverSrc})` : `linear-gradient(135deg, ${hue}99 0%, ${hue} 60%, ${hue}CC 100%)`, borderRadius: HELLOO_MEDIA_RADIUS, overflow: "hidden", isolation: "isolate", transform: "translateZ(0)" }}>{p && p.isMe ? <button type="button" onClick={() => setEditing(true)} aria-label="Change cover" className="v2-tap" style={{ position: "absolute", right: 12, bottom: 12, zIndex: 2, width: 36, height: 36, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlCamera size={17} color="#fff" /></button> : null}<span aria-hidden="true" style={{ position: "absolute", inset: 0, background: "radial-gradient(90% 120% at 100% 0%, rgba(255,255,255,0.35) 0%, transparent 55%), linear-gradient(180deg, transparent 55%, rgba(0,0,0,0.18) 100%)" }} /><div style={{ position: "absolute", left: 12, top: 12 }}><button onClick={onBack} aria-label="Back" className="v2-tap" style={{ width: 40, height: 40, borderRadius: "50%", border: "none", background: "rgba(255,255,255,0.22)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlBack size={19} color="#fff" /></button></div></div>
    <div style={{ position: "relative", zIndex: 2, display: "flex", alignItems: "flex-end", gap: 12, padding: "0 18px", marginTop: -46 }}><span style={{ position: "relative", padding: 4, borderRadius: "50%", background: HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg, display: "flex" }}><SocialFace card={card} photos={photos} size={88} />{p && p.isMe ? <button type="button" onClick={() => setEditing(true)} aria-label="Edit profile" title="Edit profile" data-testid="social-profile-edit" className="v2-tap" style={{ position: "absolute", right: 2, bottom: 2, width: 32, height: 32, borderRadius: "50%", border: `3px solid ${HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg}`, background: T.gradButton, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", padding: 0, boxSizing: "border-box" }}><HlPencil size={14} color={HT.onAccent || "#fff"} strokeWidth={2.4} /></button> : null}</span><span style={{ display: "flex", flex: 1, paddingBottom: 6, minWidth: 0 }}>{p ? <>{stat(p.posts, "posts")}{stat(p.followers, "followers", () => setPeople("followers"))}{stat(p.following, "following", () => setPeople("following"))}</> : null}</span></div>
    <div style={{ padding: "10px 18px 0", display: "flex", alignItems: "flex-start", gap: 10 }}><span style={{ flex: 1, minWidth: 0 }}><SocialName card={card} size={19} />{p && typeof p.visitors === "number" && (p.isMe || p.visitors >= 10) ? <div data-testid="social-visitors" title="Different people who have visited this shop" style={{ display: "flex", width: "fit-content", maxWidth: "100%", whiteSpace: "nowrap", alignItems: "center", gap: 6, marginTop: 6, padding: "4px 10px", borderRadius: 999, background: T.surfaceAlt, color: T.ink, fontSize: 12, fontWeight: 800 }}><SxViews size={13} color={T.accent} strokeWidth={2.6} />{socialCount(p.visitors)} {p.visitors === 1 ? "visitor" : "visitors"}<span style={{ color: T.inkFaint, fontWeight: 700 }}>· different people</span></div> : null}{card.handle && card.name && card.name !== card.handle ? <div style={{ fontSize: 13.5, color: T.inkSoft, marginTop: 3 }}>{card.name}</div> : null}{p && p.shopNow ? <SocialShopNow now={p.shopNow} testid="social-shop-now" /> : null}{p && p.bio ? <div data-testid="social-bio" style={{ fontSize: 14, color: T.ink, marginTop: 7, lineHeight: 1.45, whiteSpace: "pre-line", overflowWrap: "anywhere" }}>{p.bio}</div> : p && p.isMe ? <button type="button" onClick={() => setEditing(true)} className="v2-tap" style={{ marginTop: 7, border: "none", background: "none", padding: 0, color: T.accent, fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>+ Add a few words about you</button> : null}</span></div>
    {state.error ? <SocialNote title="Couldn't open this profile" text={state.error} /> : !p ? <SocialNote title="Loading…" /> : <>
      {p.isMe ? <div style={{ height: 10 }} /> : <div style={{ display: "flex", gap: 8, padding: "14px 18px 4px" }}><><SocialFollowButton card={p} act={act} kind="wide" testid="social-profile-follow" />{icon(HlChat, "Message", () => onMessage(p), T.accent)}{onCall ? icon(HlPhone, "Call", () => onCall(p), HT.free) : null}{(p.side || card.side) === "shop" ? icon(SxCoins, "Tip", () => act.tip(p), "#D97706") : null}</></div>}
      <SocialHighlights p={p} card={card} photos={photos} act={act} />
      <div style={{ display: "flex", margin: "12px 18px 0", padding: 4, borderRadius: 14, background: T.surfaceAlt }}>{[["posts", SxGrid, "Posts"], ["reels", SxReels, "Reels"], ["videos", SxVideo, "Videos"], ["work", WxBag, "Work"], p.side === "shop" ? ["shop", HlStore, "Shop"] : null].filter(Boolean).map(([k, I, l]) => { const on = tab === k; return <button key={k} onClick={() => (k === "shop" ? onShop(p) : setTab(k))} data-testid={`social-tab-${k}`} aria-pressed={on} aria-label={l} title={l} className="v2-tap" style={{ flex: 1, minWidth: 0, height: 40, borderRadius: 10, border: "none", background: on ? (HT.cardBg || T.surface) : "transparent", boxShadow: on ? T.shadowCard : "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 5, fontSize: 12.5, fontWeight: 800, color: on ? T.ink : T.inkSoft, cursor: "pointer", fontFamily: T.fontBody }}><I size={21} color={on ? T.ink : T.inkSoft} strokeWidth={on ? 2.3 : 1.9} /></button>; })}</div>
      {tab === "work" ? <WorkTab p={p} card={card} photos={photos} tick={workTick} onOpen={setWorkOpen} onMessage={() => onMessage(p)} onChat={(who, draft) => onMessage(who, draft)} onToast={act.toast || (() => {})} /> : <div style={{ paddingTop: 10 }}>{grid.length ? <SocialGrid posts={grid} onOpen={onOpen} /> : <SocialNote title={tab === "reels" ? (p.isMe ? "Share your first reel" : "No reels yet") : tab === "videos" ? (p.isMe ? "Share your first video" : "No videos yet") : p.isMe ? "Share your first post" : "No posts yet"} text={p.isMe ? (tab === "reels" ? "Short videos, up to 90 seconds." : tab === "videos" ? "Longer videos show here." : "Pictures, reels and videos show here.") : ""} />}</div>}
      <div style={{ height: 120 }} /></>}
  </div>{people && p ? <SocialPeopleList of={p} which={people} onWhich={setPeople} photos={photos} act={act} onBack={() => setPeople("")} /> : null}{workOpen ? <HellooWorkScreen start={workOpen} photos={photos} shopName={p && p.isMe && p.side === "shop" ? (card.handle || card.name) : ""} onClose={() => setWorkOpen("")} onChanged={() => setWorkTick((t) => t + 1)} onChat={(who, draft) => { setWorkOpen(""); onMessage(who, draft); }} onToast={act.toast || (() => {})} /> : null}{editing && p ? <SocialProfileEditor p={p} card={card} photos={photos} onClose={() => setEditing(false)} onSaved={(patch) => onEdited && onEdited(patch)} onPhoto={(data) => onPhoto && onPhoto(p.side === "shop" ? "logo:" + card.accountId : card.accountId, data)} onToast={act.toast} /> : null}</>;
}

// ── One post, full screen ───────────────────────────────────────────────
// A priced long video in the viewer: the gate first, then (per second) a
// meter while it plays, and one payment when it stops.
function useSocialWatch(post, act, active) {
  const priced = Boolean(post && post.pay && post.pay.mode && post.pay.mode !== "free" && !post.mine);
  const [state, setState] = useStateH40(priced ? { loading: true } : { ok: true });
  const [pin, setPin] = useStateH40(false);
  const played = useRefH40(0);
  const watchRef = useRefH40(null);
  const [tick, setTick] = useStateH40(0);
  const [out, setOut] = useStateH40(false);
  const load = useCallbackH40(() => {
    if (!priced) return;
    socialApi.watchQuote(post.id).then((r) => { const a = r.access || {}; if (a.ok && a.watchId) watchRef.current = { id: a.watchId, start: 0 }; setState({ ok: Boolean(a.ok), access: a, quote: r.quote || null }); })
      .catch((e) => setState({ ok: false, err: (e && e.message) || "Couldn't check the price." }));
  }, [post && post.id, priced]);
  useEffectH40(() => { if (priced && active) load(); }, [load, active]);
  // Every 15 s while watching: tell the server what has played.
  useEffectH40(() => {
    if (!priced || !state.ok || !watchRef.current) return undefined;
    const t = setInterval(() => { const w = watchRef.current; if (!w) return; setTick((n) => n + 1); socialApi.watchBeat(w.id, Math.floor(played.current)).then((r) => { if (r && r.ended) { setOut(true); stop(); } }).catch(() => {}); }, 15000);
    const ui = setInterval(() => setTick((n) => n + 1), 1000);
    return () => { clearInterval(t); clearInterval(ui); };
  }, [priced, state.ok, watchRef.current && watchRef.current.id]);
  const stop = useCallbackH40(() => {
    const w = watchRef.current;
    if (!w) return;
    watchRef.current = null;
    const seconds = Math.floor(played.current);
    socialApi.watchStop(w.id, seconds).then((r) => {
      const wt = r && r.watch;
      if (wt && wt.charged > 0 && act && act.toast) act.toast(`Paid ${hellooMoneyText(wt.charged, wt.currency)} for ${socialClock(wt.seconds)} watched`);
    }).catch(() => {});
    setState((st) => Object.assign({}, st, { ok: false, access: { ok: false, why: "pay" } }));
    load();
  }, [act, load]);
  // Leaving the video (back, swipe away): the one payment.
  useEffectH40(() => () => { if (watchRef.current) stop(); }, []);
  useEffectH40(() => { if (!active && watchRef.current) stop(); }, [active]);
  const start = (pinValue) => {
    const q = state.quote;
    if (!q) return;
    if (!pinValue) { setPin(true); return; }
    setPin(false);
    setState((st) => Object.assign({}, st, { busy: true, err: "" }));
    socialApi.watchStart(post.id, Object.assign({ pin: pinValue, saw: q.mode === "once" ? { price: q.price } : { perMinute: q.perMinute } }, post.viaClip ? { viaClip: post.viaClip } : {})).then((r) => {
      const a = r.access || {};
      played.current = 0; setOut(false);
      if (a.watchId) watchRef.current = { id: a.watchId };
      if (a.why === "bought" && act && act.toast) act.toast(`Bought · ${socialAccessText(q.accessHours)}`);
      setState({ ok: Boolean(a.ok), access: a, quote: q, watch: r.watch || null });
    }).catch((e) => { const b = e && e.body; setState((st) => Object.assign({}, st, { busy: false, err: (e && e.message) || "Couldn't start.", quote: (b && b.quote) || st.quote })); });
  };
  const q = state.quote;
  const meter = priced && state.ok && watchRef.current && q && q.mode === "second" ? { seconds: played.current, cost: socialCostOf(played.current, q.perMinute, Math.max(0, (q.cap || 0) - (q.paidSoFar || 0))), currency: q.currency, perMinute: q.perMinute } : null;
  return { priced, state, pin, setPin, start, stop, meter, onPlayed: priced ? (d) => { played.current += d; } : null, out, tick };
}

function SocialViewer({ post, photos, act, muted, onMuted, onBack, embedded = false, top = null, chip = null, autoScroll = false, onAutoScroll = null, onNext = null, active = true }) {
  const watch = useSocialWatch(post, act, active);
  // A reel with its full video: swipe across (either way) to watch all of it.
  const across = useRefH40(null);
  const onAcrossStart = (e) => { const t = e.touches && e.touches[0]; across.current = t ? { x: t.clientX, y: t.clientY } : null; };
  const onAcrossEnd = (e) => {
    const st = across.current; across.current = null;
    const t = e.changedTouches && e.changedTouches[0];
    if (!st || !t || !post.fullVideo) return;
    const dx = t.clientX - st.x, dy = t.clientY - st.y;
    if (Math.abs(dx) > 70 && Math.abs(dy) < Math.abs(dx) * 0.6) act.fullVideo(post);
  };
  // Double tap the picture or video to like it (a second double tap does
  // not take the like back).
  const [burst, setBurst] = useStateH40(false);
  const lastTap = useRefH40(0);
  const onTap = () => {
    const now = Date.now();
    if (now - lastTap.current < 320) { if (!post.liked) act.like(post, true); setBurst(true); setTimeout(() => setBurst(false), 650); lastTap.current = 0; return; }
    lastTap.current = now;
  };
  const m = post.media || [];
  const video = m[0] && m[0].kind === "video";
  const tag = (post.tags || [])[0];
  // One column on the right: every icon in the same round, every count
  // under it on the same line, so they sit straight whatever the numbers.
  // One column on the right, like the reels apps: plain white icons (no
  // round behind them) with the count right under each, all in one line.
  // The side column: every action is the same 40px-high cell with a 22px
  // line icon at its top, so the icons sit at one even step whether or
  // not there is a count under them. (14 Dec, the founder: "a little
  // smaller", each count centred under its icon; counts never pass five
  // characters, socialCount sees to that, so "999T+" still fits.)
  const side = (I, n, fn, fill, label, testid, pressed) => { const Tag = fn ? "button" : "span"; const has = n !== "" && n !== null && n !== undefined; return <Tag onClick={fn || undefined} aria-label={label} aria-pressed={pressed} data-testid={testid} className={fn ? "v2-tap" : undefined} style={{ width: 44, height: 40, flexShrink: 0, boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-start", gap: 3, color: "#fff", fontSize: 10.5, fontWeight: 800, lineHeight: 1, textShadow: "0 1px 4px rgba(0,0,0,0.6)", border: "none", background: "none", padding: 0, margin: 0, cursor: fn ? "pointer" : "default", fontFamily: T.fontBody, fontVariantNumeric: "tabular-nums" }}><I size={22} color={fill || "#fff"} fill={fill && I !== SxRepost ? fill : "none"} strokeWidth={fill && I === SxRepost ? 2.6 : 2} style={{ display: "block", flexShrink: 0, filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.55))" }} />{has ? <span style={{ display: "block", width: "100%", height: 11, lineHeight: "11px", textAlign: "center", whiteSpace: "nowrap", letterSpacing: -0.2 }}>{n}</span> : null}</Tag>; };
  return <div data-testid="social-viewer" onTouchStart={onAcrossStart} onTouchEnd={onAcrossEnd} style={{ position: "absolute", inset: 0, zIndex: embedded ? 1 : 50, background: "#000", overflow: "hidden", fontFamily: T.fontBody }}>
    {/* No picture without "Confirm it's you": say so here, not a black screen. */}
    <div style={{ position: "absolute", left: 10, right: 10, top: "34%", zIndex: 6 }}><GloobalSealedGate onSetup={() => { try { window.open("https://gloobalv3.netlify.app/", "_blank", "noopener"); } catch (e) { /* fine */ } }} /></div>
    <div data-testid="social-viewer-media" onClick={onTap} style={{ position: "absolute", inset: 0 }}>{video ? (watch.state.ok ? <SocialVideo src={socialMediaSrc(m[0])} muted={muted} onMuted={onMuted} controls autoScroll={autoScroll} onAutoScroll={onAutoScroll} onEnded={onNext} onPlayed={watch.onPlayed} stopNow={watch.out} /> : <div style={{ width: "100%", height: "100%", background: "#05070d" }} />) : <div style={{ display: "flex", width: "100%", height: "100%", overflowX: "auto", scrollSnapType: "x mandatory", scrollbarWidth: "none" }}>{m.map((x) => <img key={x.id} src={socialMediaSrc(x)} alt="" style={{ flex: "0 0 100%", width: "100%", height: "100%", objectFit: "contain", scrollSnapAlign: "start" }} />)}</div>}</div>
    {burst ? <span data-testid="social-viewer-burst" style={{ position: "absolute", inset: 0, zIndex: 2, display: "flex", alignItems: "center", justifyContent: "center", pointerEvents: "none" }}><SxHeart size={110} color="#fff" fill="#fff" style={{ filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.45))" }} /></span> : null}
    <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0.4) 0%, transparent 20%, transparent 55%, rgba(0,0,0,0.75) 100%)", pointerEvents: "none" }} />
    {top}
    <button onClick={onBack} aria-label="Back" className="v2-tap" style={{ position: "absolute", zIndex: 3, left: 12, top: "calc(12px + env(safe-area-inset-top, 0px))", width: 40, height: 40, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.35)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlBack size={21} color="#fff" /></button>
    {/* (9 Dec) The side icons sit together in one rounded, see-through box,
        so they read as one set over any picture. */}
    <div data-testid="social-viewer-side" style={{ position: "absolute", right: 10, bottom: `calc(${tag ? 100 : 26}px + env(safe-area-inset-bottom, 0px))`, width: 50, boxSizing: "border-box", padding: "8px 3px", borderRadius: 28, background: "rgba(0,0,0,0.38)", border: "1px solid rgba(255,255,255,0.16)", backdropFilter: "blur(14px)", WebkitBackdropFilter: "blur(14px)", boxShadow: "0 8px 24px rgba(0,0,0,0.28)", display: "flex", flexDirection: "column", gap: 4, alignItems: "center" }}>
      {side(SxHeart, socialCount(post.likes), () => act.like(post, !post.liked), post.liked ? "#E11D48" : null, post.liked ? "Unlike" : "Like", "social-viewer-like", Boolean(post.liked))}
      {side(SxComment, socialCount(post.comments), () => act.comments(post), null, "Comments", "social-viewer-comments")}
      {side(SxRepost, socialCount(post.reposts || 0), post.mine ? null : () => act.repost(post, !post.reposted), post.reposted ? "#22C55E" : null, post.reposted ? "Take back your repost" : "Repost to your followers", "social-viewer-repost", Boolean(post.reposted))}
      {side(HlSend, "", () => act.share(post), null, "Share", "social-viewer-share")}
      {side(SxSave, socialCount(post.saves || 0), () => act.save(post, !post.saved), post.saved ? "#FACC15" : null, post.saved ? "Remove from saved" : "Save", "social-viewer-save", Boolean(post.saved))}
      {side(SxViews, socialCount(post.views || 0), null, null, `${post.views || 0} ${(post.views || 0) === 1 ? "person" : "people"} saw this`, "social-viewer-views")}
      {side(SxLines, "", () => act.more(post), null, "More", "social-viewer-more")}
    </div>
    <div style={{ position: "absolute", left: 16, right: 72, bottom: `calc(${tag ? 100 : 30}px + env(safe-area-inset-bottom, 0px))`, color: "#fff" }}>{chip}{post.clipOf && act.fullFilm ? <HellooFullFilmButton post={post} onOpen={act.fullFilm} /> : null}{post.fullVideo ? <button type="button" data-testid="social-viewer-fullvideo" onClick={() => act.fullVideo(post)} aria-label="Watch the full video" className="v2-tap" style={{ display: "inline-flex", alignItems: "center", gap: 7, height: 32, padding: "0 12px 0 10px", marginBottom: 10, borderRadius: 10, border: "none", background: "rgba(255,255,255,0.22)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", color: "#fff", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, textShadow: "0 1px 3px rgba(0,0,0,0.4)" }}><SxVideo size={16} color="#fff" />Full video<HlChevron size={15} color="#fff" /></button> : null}<div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}><button onClick={() => { onBack(); act.profile(post.author); }} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 8, border: "none", background: "none", padding: 0, cursor: "pointer", minWidth: 0, flexShrink: 1 }}><SocialFace card={post.author} photos={photos} size={34} /><SocialName card={post.author} size={14.5} color="#fff" /></button>{!post.mine && !act.isFollowing(post.author) ? <span style={{ display: "inline-flex", flexShrink: 0 }}><SocialFollowButton card={post.author} act={act} kind="glass" testid="social-viewer-follow" /></span> : null}</div>{socialCaptionShown(post.caption) ? <div style={{ fontSize: 14, marginTop: 9, lineHeight: 1.4, maxHeight: 80, overflowY: "auto", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><SocialCaption text={post.caption} onTag={(t) => { onBack(); act.tag(t); }} mentions={post.mentions} onMention={(c) => { onBack(); act.profile(c); }} color="#fff" /></div> : null}</div>
    {tag ? <div style={{ position: "absolute", left: 12, right: 12, bottom: "calc(22px + env(safe-area-inset-bottom, 0px))" }}><SocialTagCard tag={tag} onShopItem={act.shopItem} /></div> : null}
    {/* A priced video: its price at the top; while it plays, what it has cost
        so far. Before it may play: what it costs and what your balance covers. */}
    {watch.priced && !watch.meter ? <span style={{ position: "absolute", zIndex: 3, right: 12, top: "calc(16px + env(safe-area-inset-top, 0px))" }}><SocialPriceChip pay={post.pay} dark /></span> : null}
    {watch.meter ? <span data-testid="social-watch-meter" aria-live="polite" style={{ position: "absolute", zIndex: 3, right: 12, top: "calc(14px + env(safe-area-inset-top, 0px))", display: "inline-flex", alignItems: "center", gap: 8, height: 34, padding: "0 12px", borderRadius: 999, background: "rgba(0,0,0,0.55)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)", color: "#fff", fontSize: 13, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}><span style={{ width: 8, height: 8, borderRadius: "50%", background: "#FACC15" }} />{socialClock(watch.meter.seconds)}<span style={{ opacity: 0.5 }}>·</span>{hellooMoneyText(watch.meter.cost, watch.meter.currency).split(" | ")[0]}</span> : null}
    {watch.priced && !watch.state.ok && !watch.state.loading ? <SocialWatchGate post={post} quote={watch.state.quote} access={watch.state.access} busy={Boolean(watch.state.busy)} err={watch.state.err || (watch.out ? "Your balance ran out, so it stopped. Add money to keep watching." : "")} onWatch={() => watch.start()} onBack={onBack} /> : null}
    {watch.pin && typeof PayPinModal === "function" ? <PayPinModal open onClose={() => watch.setPin(false)} amountLabel={watch.state.quote && watch.state.quote.mode === "second" ? `${hellooMoneyText(watch.state.quote.perMinute, watch.state.quote.currency)}/min` : hellooMoneyText((watch.state.quote || {}).price, (watch.state.quote || {}).currency)} onVerified={(pinValue) => watch.start(pinValue)} /> : null}
  </div>;
}


// ── Reels and Videos, one after another ─────────────────────────────────
// Full screen, swipe up for the next. Reels ⇄ Videos at the top.
// (26 Nov) A swipe moves one page (a reel, a video, a shared post), every
// time. The browser alone needs a drag past half the screen or a fast
// flick, and otherwise springs back to the same one — which felt like
// Reels not scrolling. Here a clear swipe up or down (40 px, or a quick
// 12) goes to the next or the one before. Across is left alone (it opens a
// reel's full video, or turns a post's photos).
function useSocialPager(box, count) {
  const drag = useRefH40(null);
  const onTouchStart = (e) => { const t = e.touches && e.touches[0]; const el = box.current; drag.current = t && el && e.touches.length === 1 ? { x: t.clientX, y: t.clientY, at: Date.now(), from: el.scrollTop } : null; };
  const onTouchEnd = (e) => {
    const d = drag.current; drag.current = null;
    const t = e.changedTouches && e.changedTouches[0]; const el = box.current;
    if (!d || !t || !el || !count) return;
    const dy = t.clientY - d.y, dx = t.clientX - d.x;
    if (Math.abs(dx) > Math.abs(dy) || Math.abs(dy) < 12) return;
    const h = Math.max(1, el.clientHeight);
    const from = Math.round(d.from / h);
    const quick = Math.abs(dy) / Math.max(1, Date.now() - d.at) > 0.35;
    let to = from;
    if (dy < -40 || (dy < -12 && quick)) to = from + 1;
    else if (dy > 40 || (dy > 12 && quick)) to = from - 1;
    to = Math.max(0, Math.min(to, count - 1));
    requestAnimationFrame(() => { try { el.scrollTo({ top: to * h, behavior: "smooth" }); } catch (er) { el.scrollTop = to * h; } });
  };
  return { onTouchStart, onTouchEnd };
}

function SocialReels({ format, onFormat, list, setList, photos, act, muted, onMuted, onBack, sharedNew = 0 }) {
  const box = useRefH40(null);
  const [at, setAt] = useStateH40(0);
  const [err, setErr] = useStateH40("");
  const busy = useRefH40(false);
  const load = useCallbackH40((more) => {
    if (busy.current) return; busy.current = true; setErr("");
    socialApi.reels(format, more && list ? list.before : "").then((r) => {
      setList((old) => (more && old && old.format === format ? { format, posts: [...old.posts, ...(r.posts || []).filter((p) => !old.posts.some((x) => x.id === p.id))], before: r.before, end: r.end } : { format, posts: r.posts || [], before: r.before, end: r.end }));
    }).catch((e) => setErr((e && e.message) || "Couldn't load them.")).finally(() => { busy.current = false; });
  }, [format, list, setList]);
  useEffectH40(() => { if (!list || list.format !== format) { setAt(0); if (box.current) box.current.scrollTop = 0; load(false); } }, [format]);
  const posts = list && list.format === format ? list.posts : null;
  const pager = useSocialPager(box, posts ? posts.length : 0);
  // Auto scroll (9 Dec): when a reel ends, the next one comes up.
  const [autoScroll, setAutoScroll] = useStateH40(socialAutoScrollSaved);
  const changeAutoScroll = (on) => { setAutoScroll(on); try { localStorage.setItem(socialAutoScrollKey, on ? "1" : "0"); } catch (e) { /* private window */ } };
  const goNext = (i) => { const el = box.current; if (!el || !posts || i + 1 >= posts.length) return; const h = Math.max(1, el.clientHeight); try { el.scrollTo({ top: (i + 1) * h, behavior: "smooth" }); } catch (e) { el.scrollTop = (i + 1) * h; } };
  const onScroll = () => {
    const el = box.current; if (!el) return;
    const i = Math.round(el.scrollTop / Math.max(1, el.clientHeight));
    if (i !== at) setAt(i);
    if (posts && list && !list.end && i >= posts.length - 3) load(true);
  };
  const tabs = <div data-testid="social-reels-tabs" style={{ position: "absolute", top: "calc(14px + env(safe-area-inset-top, 0px))", left: 0, right: 0, zIndex: 5, display: "flex", justifyContent: "center", gap: 22, pointerEvents: "none" }}>{[["reel", "Reels"], ["video", "Videos"]].map(([k, l]) => <button key={k} type="button" data-testid={`social-reels-${k}`} aria-pressed={format === k} onClick={() => onFormat(k)} className="v2-tap" style={{ pointerEvents: "auto", border: "none", background: "none", padding: "4px 2px", cursor: "pointer", color: "#fff", opacity: format === k ? 1 : 0.6, fontSize: 17, fontWeight: 900, fontFamily: T.fontDisplay, textShadow: "0 1px 4px rgba(0,0,0,0.6)", borderBottom: format === k ? "2.5px solid #fff" : "2.5px solid transparent" }}>{l}</button>)}</div>;
  return <div data-testid="social-reels" style={{ position: "absolute", inset: 0, zIndex: 45, background: "#000", fontFamily: T.fontBody }}>
    {tabs}
    <button type="button" onClick={() => act.saved()} aria-label="Saved" title="Saved" data-testid="social-reels-saved" className="v2-tap" style={{ position: "absolute", top: "calc(8px + env(safe-area-inset-top, 0px))", right: 10, zIndex: 6, width: 44, height: 44, borderRadius: "50%", border: "none", background: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", padding: 0 }}><SxSaved size={24} color="#fff" style={{ filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.6))" }} />{sharedNew ? <span data-testid="social-shared-new" style={{ position: "absolute", top: 2, right: 0, minWidth: 18, height: 18, padding: "0 5px", boxSizing: "border-box", borderRadius: 9, background: "#EF4444", color: "#fff", fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>{sharedNew}</span> : null}</button>
    <div ref={box} onScroll={onScroll} {...pager} data-testid="social-reels-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", scrollSnapType: "y mandatory", scrollbarWidth: "none", overscrollBehavior: "contain" }}>
      {posts === null ? <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", opacity: 0.7, fontSize: 14 }}>{err || "Loading…"}</div>
        : posts.length === 0 ? <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, color: "#fff", padding: 30, textAlign: "center" }}>{format === "reel" ? <SxReels size={40} color="#fff" /> : <SxVideo size={40} color="#fff" />}<b style={{ fontSize: 17 }}>{format === "reel" ? "No reels yet" : "No videos yet"}</b><span style={{ fontSize: 13.5, opacity: 0.75 }}>{format === "reel" ? "Short videos people share show up here, one after another." : "Longer videos people share show up here."}</span></div>
          : posts.map((p, i) => <div key={p.id} data-testid="social-reels-page" style={{ position: "relative", height: "100%", scrollSnapAlign: "start", scrollSnapStop: "always" }}>{Math.abs(i - at) <= 1 ? <SocialViewer post={p} photos={photos} act={act} muted={muted} onMuted={onMuted} onBack={onBack} embedded active={i === at} autoScroll={autoScroll} onAutoScroll={changeAutoScroll} onNext={i + 1 < posts.length ? () => goNext(i) : null} /> : null}</div>)}
    </div>
  </div>;
}

// ── SAVED, IN COLLECTIONS ───────────────────────────────────────────────
//
// Everything you saved, and collections of your own: Funny, Movies, Must
// watch, Rewatch, Learning — whatever you name them. Only you see them,
// until you share one: then the people you send it to can look through it
// and save a copy of their own.

// A collection's picture: its newest post, or its emoji on a soft tile.
function SocialCollectionCover({ c, size = "100%", radius = HELLOO_MEDIA_RADIUS, big = false }) {
  const m = c && c.cover && (c.cover.media || [])[0];
  const src = m ? socialMediaSrc(m) : "";
  const isVideo = m && m.kind === "video";
  return <span style={{ position: "relative", display: "block", width: size, aspectRatio: big ? undefined : "1 / 1", height: big ? "100%" : undefined, borderRadius: radius, overflow: "hidden", background: T.surfaceSunk || T.surfaceAlt, flexShrink: 0 }}>
    {src ? (isVideo ? <video src={src} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} /> : <img src={src} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />)
      : <span style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", fontSize: big ? 44 : 26 }}>{(c && c.emoji) || <SxSaved size={big ? 34 : 22} color={T.inkFaint} />}</span>}
  </span>;
}

// Name a new collection (or rename one): a name and an emoji.
function SocialCollectionNameSheet({ title = "New collection", start = null, busy = false, onSave, onClose }) {
  const [name, setName] = useStateH40((start && start.name) || "");
  const [emoji, setEmoji] = useStateH40((start && start.emoji) || "📁");
  const ok = name.trim().length > 0 && !busy;
  return <HellooSheet title={title} onClose={onClose} zIndex={74}><div data-testid="social-collection-name" style={{ fontFamily: T.fontBody }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10 }}><span style={{ width: 52, height: 52, borderRadius: 16, background: T.surfaceAlt, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28, flexShrink: 0 }}>{emoji}</span><input autoFocus value={name} maxLength={24} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && ok) onSave(name.trim(), emoji); }} placeholder="Funny, Movies, Must watch…" data-testid="social-collection-name-input" style={{ flex: 1, minWidth: 0, height: 50, borderRadius: 14, border: `1px solid ${T.line}`, padding: "0 14px", fontSize: 15.5, fontWeight: 700, color: T.ink, background: T.surface, fontFamily: T.fontBody, outline: "none" }} /></div>
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12 }}>{SOCIAL_COLLECTION_EMOJI.map((e) => <button key={e} type="button" onClick={() => setEmoji(e)} aria-pressed={emoji === e} className="v2-tap" style={{ width: 42, height: 42, borderRadius: 12, border: emoji === e ? `2px solid ${T.accent}` : `1px solid ${T.line}`, background: emoji === e ? T.accentSoft : T.surface, fontSize: 21, cursor: "pointer", padding: 0 }}>{e}</button>)}</div>
    <div style={{ marginTop: 16 }}><HellooPrimary disabled={!ok} onClick={() => onSave(name.trim(), emoji)}>{busy ? "Saving…" : start ? "Save" : "Create"}</HellooPrimary></div>
  </div></HellooSheet>;
}

// After the bookmark: which collections this post goes in. It is saved
// already; ticking a collection puts it there too.
function SocialCollectPick({ post, onClose, onToast, onOpenSaved, onSaved }) {
  const [data, setData] = useStateH40(null);
  const [err, setErr] = useStateH40("");
  const [busyId, setBusyId] = useStateH40("");
  const [naming, setNaming] = useStateH40(null); // null | { name, emoji }
  const [making, setMaking] = useStateH40(false);
  const load = () => socialApi.collections(post.id).then((r) => setData(r)).catch((e) => setErr((e && e.message) || "Couldn't load your collections."));
  useEffectH40(() => { load(); }, [post.id]);
  const flip = (c) => {
    if (busyId) return;
    const on = !c.has; setBusyId(c.id);
    setData((d) => Object.assign({}, d, { collections: d.collections.map((x) => (x.id === c.id ? Object.assign({}, x, { has: on, count: Math.max(0, x.count + (on ? 1 : -1)) }) : x)) }));
    socialApi.collect(c.id, post.id, on).then(() => { onToast(on ? `In ${c.name}` : `Out of ${c.name}`); if (on && onSaved) onSaved(); }).catch((e) => { onToast((e && e.message) || "Couldn't do that."); load(); }).finally(() => setBusyId(""));
  };
  const make = (name, emoji) => {
    setMaking(true);
    socialApi.newCollection(name, emoji, post.id).then((r) => { setNaming(null); onToast(`Saved to ${r.collection.name}`); if (onSaved) onSaved(); load(); }).catch((e) => onToast((e && e.message) || "Couldn't make it.")).finally(() => setMaking(false));
  };
  const list = (data && data.collections) || [];
  const ideas = SOCIAL_COLLECTION_IDEAS.filter(([, n]) => !list.some((c) => c.name.toLowerCase() === n.toLowerCase())).slice(0, 5);
  const m = (post.media || [])[0]; const src = m ? socialMediaSrc(m) : "";
  return <><HellooSheet label="Save to a collection" onClose={onClose} zIndex={72}><div data-testid="social-collect" style={{ fontFamily: T.fontBody }}>
    <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 12 }}><span style={{ width: 48, height: 48, borderRadius: 12, overflow: "hidden", background: T.surfaceSunk || T.surfaceAlt, flexShrink: 0 }}>{src ? (m.kind === "video" ? <video src={src} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />) : null}</span><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 16, color: T.ink, fontFamily: T.fontDisplay }}>Saved</b><span style={{ fontSize: 12.5, color: T.inkSoft }}>Put it in a collection too</span></span>{onOpenSaved ? <button type="button" onClick={() => { onClose(); onOpenSaved(); }} data-testid="social-collect-all" className="v2-tap" style={{ border: "none", background: T.surfaceAlt, color: T.ink, borderRadius: 999, padding: "8px 12px", fontSize: 12.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>See all</button> : null}</div>
    {data === null ? <div style={{ padding: "18px 0", textAlign: "center", color: T.inkSoft, fontSize: 13 }}>{err || "Loading…"}</div> : <>
      {list.length ? <HellooCard style={{ maxHeight: "38vh", overflowY: "auto" }}>{list.map((c, i) => <button key={c.id} type="button" onClick={() => flip(c)} data-testid="social-collect-row" aria-pressed={Boolean(c.has)} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "10px 12px", border: "none", borderTop: i ? `1px solid ${T.line}` : "none", background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><span style={{ width: 44 }}><SocialCollectionCover c={c} radius={12} /></span><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14.5, color: T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c.emoji ? `${c.emoji} ` : ""}{c.name}</b><span style={{ fontSize: 12, color: T.inkSoft }}>{c.count} {c.count === 1 ? "post" : "posts"}{c.shared ? " · shared" : ""}</span></span><span style={{ width: 26, height: 26, borderRadius: "50%", border: c.has ? "none" : `2px solid ${T.line}`, background: c.has ? T.ink : "none", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>{c.has ? <HlCheck size={15} color={T.surface} strokeWidth={3} /> : null}</span></button>)}</HellooCard> : null}
      <div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 0.8, color: T.inkSoft, margin: "14px 2px 8px" }}>{list.length ? "OR START ONE" : "START A COLLECTION"}</div>
      <div data-testid="social-collect-ideas" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{ideas.map(([e, n]) => <button key={n} type="button" onClick={() => make(n, e)} disabled={making} className="v2-tap" style={{ border: `1px solid ${T.line}`, background: T.surface, color: T.ink, borderRadius: 999, padding: "8px 13px", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{e} {n}</button>)}<button type="button" onClick={() => setNaming({})} data-testid="social-collect-new" className="v2-tap" style={{ border: "none", background: T.ink, color: T.surface, borderRadius: 999, padding: "8px 13px", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, display: "inline-flex", alignItems: "center", gap: 6 }}><SxNewFolder size={15} />New</button></div>
    </>}
  </div></HellooSheet>{naming ? <SocialCollectionNameSheet busy={making} onSave={make} onClose={() => setNaming(null)} /> : null}</>;
}

// Shared with me: what your people sent you, full screen, one after
// another. A chip says who sent each one; the bookmark keeps it in a
// collection; what you don't keep drops off after 30 days.
function SocialSharedShelf({ list, setList, photos, act, muted, onMuted, onBack, onReply, onToast }) {
  const box = useRefH40(null);
  const [at, setAt] = useStateH40(0);
  const [err, setErr] = useStateH40("");
  useHellooBackLayer(true, onBack);
  useEffectH40(() => {
    let live = true;
    socialApi.shared().then((r) => { if (!live) return; setList({ items: r.items || [], days: r.days || 30 }); socialApi.sharedSeen().catch(() => {}); }).catch((e) => live && setErr((e && e.message) || "Couldn't load it."));
    return () => { live = false; };
  }, []);
  const items = list ? list.items : null;
  const pager = useSocialPager(box, items ? items.length : 0);
  const onScroll = () => { const el = box.current; if (!el) return; const i = Math.round(el.scrollTop / Math.max(1, el.clientHeight)); if (i !== at) setAt(i); };
  const drop = (it) => { setList((l) => (l ? Object.assign({}, l, { items: l.items.filter((x) => x.post.id !== it.post.id) }) : l)); socialApi.sharedDrop(it.post.id).then(() => onToast("Taken off your shelf")).catch(() => {}); };
  const chipOf = (it) => {
    const first = it.by[0]; const more = it.by.length - 1;
    const name = (first.name || "").split(" ")[0] || "Someone";
    return <div data-testid="social-shared-chip" style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
      <button type="button" onClick={() => onReply(first)} aria-label={`Shared by ${name}${more > 0 ? ` and ${more} more` : ""}. Reply`} className="v2-tap" style={{ display: "inline-flex", alignItems: "center", gap: 8, maxWidth: "100%", border: "none", borderRadius: 999, padding: "5px 12px 5px 5px", background: "rgba(255,255,255,0.94)", color: "#111", cursor: "pointer", fontFamily: T.fontBody, boxShadow: "0 4px 14px rgba(0,0,0,0.35)" }}>
        <span style={{ display: "inline-flex" }}>{it.by.slice(0, 3).map((c, i) => <span key={c.accountId} style={{ marginLeft: i ? -10 : 0, borderRadius: "50%", border: "2px solid #fff", lineHeight: 0 }}><SocialFace card={c} photos={photos} size={26} /></span>)}</span>
        <span style={{ fontSize: 12.5, fontWeight: 800, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Shared by {name}{more > 0 ? ` +${more}` : ""}</span>
        <HlChat size={15} color="#111" style={{ flexShrink: 0 }} />
      </button>
      <button type="button" onClick={() => drop(it)} aria-label="Take off my shelf" title="Take off my shelf" data-testid="social-shared-drop" className="v2-tap" style={{ width: 34, height: 34, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.45)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0, padding: 0 }}><HlX size={16} color="#fff" /></button>
    </div>;
  };
  return <div data-testid="social-shared" style={{ position: "absolute", inset: 0, zIndex: 48, background: "#000", fontFamily: T.fontBody }}>
    <div style={{ position: "absolute", top: "calc(18px + env(safe-area-inset-top, 0px))", left: 0, right: 0, zIndex: 5, textAlign: "center", pointerEvents: "none", color: "#fff", fontSize: 16, fontWeight: 900, fontFamily: T.fontDisplay, textShadow: "0 1px 4px rgba(0,0,0,0.6)" }}>Shared with me{items && items.length ? <span style={{ opacity: 0.7, fontWeight: 700 }}> · {Math.min(at + 1, items.length)}/{items.length}</span> : null}</div>
    <div ref={box} onScroll={onScroll} {...pager} data-testid="social-shared-scroll" style={{ position: "absolute", inset: 0, overflowY: "auto", scrollSnapType: "y mandatory", scrollbarWidth: "none", overscrollBehavior: "contain" }}>
      {items === null ? <div style={{ height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#fff", opacity: 0.7, fontSize: 14 }}>{err || "Loading…"}</div>
        : items.length === 0 ? <div style={{ height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, color: "#fff", padding: 30, textAlign: "center" }}><SxSaved size={40} color="#fff" /><b style={{ fontSize: 17 }}>Nothing shared with you yet</b><span style={{ fontSize: 13.5, opacity: 0.75, lineHeight: 1.45 }}>When people you saved or follow share a reel, post or video with you, it waits here — not in your chats.</span><button type="button" onClick={onBack} className="v2-tap" style={{ marginTop: 8, border: "none", borderRadius: 999, padding: "10px 22px", background: "#fff", color: "#111", fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Back</button></div>
          : items.map((it, i) => <div key={it.post.id} data-testid="social-shared-page" style={{ position: "relative", height: "100%", scrollSnapAlign: "start", scrollSnapStop: "always" }}>{Math.abs(i - at) <= 1 ? <SocialViewer post={it.post} photos={photos} act={act} muted={muted} onMuted={onMuted} onBack={onBack} embedded chip={chipOf(it)} /> : null}</div>)}
    </div>
  </div>;
}

// The Saved screen: everything you saved, then your collections.
function SocialSaved({ onBack, onOpen, onToast, onShared }) {
  const [data, setData] = useStateH40(null);
  const [err, setErr] = useStateH40("");
  const [naming, setNaming] = useStateH40(false);
  const [busy, setBusy] = useStateH40(false);
  useHellooBackLayer(true, onBack);
  const load = () => socialApi.collections().then((r) => setData(r)).catch((e) => setErr((e && e.message) || "Couldn't load it."));
  const [inbox, setInbox] = useStateH40(null);
  useEffectH40(() => { load(); socialApi.shared().then((r) => setInbox(r)).catch(() => setInbox({ items: [], new: 0 })); }, []);
  const make = (name, emoji) => { setBusy(true); socialApi.newCollection(name, emoji).then((r) => { setNaming(false); onToast(`${r.collection.name} made · save reels into it`); load(); }).catch((e) => onToast((e && e.message) || "Couldn't make it.")).finally(() => setBusy(false)); };
  const list = (data && data.collections) || [];
  const ideas = SOCIAL_COLLECTION_IDEAS.filter(([, n]) => !list.some((c) => c.name.toLowerCase() === n.toLowerCase())).slice(0, 6);
  const tile = (c, key, label, sub, fn, testid, badge) => <button key={key} type="button" onClick={fn} data-testid={testid} className="v2-tap" style={{ border: "none", background: "none", padding: 0, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody, minWidth: 0 }}><span style={{ position: "relative", display: "block" }}><SocialCollectionCover c={c} radius={HELLOO_MEDIA_RADIUS} />{badge ? <span style={{ position: "absolute", top: 8, right: 8, width: 26, height: 26, borderRadius: "50%", background: "rgba(0,0,0,0.55)", display: "flex", alignItems: "center", justifyContent: "center" }}>{badge}</span> : null}</span><b style={{ display: "block", marginTop: 7, fontSize: 14.5, color: T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{label}</b><span style={{ fontSize: 12, color: T.inkSoft }}>{sub}</span></button>;
  return <div data-testid="social-saved" style={{ position: "absolute", inset: 0, zIndex: 46, background: HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "calc(10px + env(safe-area-inset-top, 0px)) 14px 8px" }}><NavBackButton onClick={onBack} /><b style={{ flex: 1, fontSize: 20, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay, letterSpacing: -0.3 }}>Saved</b><HellooRoundButton Icon={SxNewFolder} label="New collection" onClick={() => setNaming(true)} /></div>
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "6px 14px 40px" }}>
      {data === null ? <SocialNote title={err ? "Couldn't load it" : "Loading…"} text={err} /> : <>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
          {tile({ cover: inbox && inbox.items[0] ? inbox.items[0].post : null, emoji: "" }, "shared", "Shared with me", inbox ? (inbox.items.length ? `${inbox.items.length} from your people` : "From your people") : "…", onShared, "social-saved-shared", inbox && inbox.new ? <b style={{ color: "#fff", fontSize: 12 }}>{inbox.new}</b> : null)}
          {tile({ cover: data.cover, emoji: "" }, "all", "All saved", `${data.saved || 0} ${data.saved === 1 ? "post" : "posts"}`, () => onOpen({ all: true }), "social-saved-all")}
          {list.map((c) => tile(c, c.id, `${c.emoji ? `${c.emoji} ` : ""}${c.name}`, `${c.count} ${c.count === 1 ? "post" : "posts"}`, () => onOpen(c), "social-saved-collection", c.shared ? <SxGlobe size={14} color="#fff" /> : null))}
        </div>
        {ideas.length ? <><div style={{ fontSize: 11.5, fontWeight: 800, letterSpacing: 0.8, color: T.inkSoft, margin: "22px 2px 8px" }}>START A COLLECTION</div><div data-testid="social-saved-ideas" style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{ideas.map(([e, n]) => <button key={n} type="button" disabled={busy} onClick={() => make(n, e)} className="v2-tap" style={{ border: `1px solid ${T.line}`, background: HT.cardBg || T.surface, color: T.ink, borderRadius: 999, padding: "9px 14px", fontSize: 13.5, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{e} {n}</button>)}</div></> : null}
        <div style={{ fontSize: 12.5, color: T.inkSoft, lineHeight: 1.5, margin: "18px 2px 0" }}>Only you see what you saved. Share a collection and the people you send it to can look through it and keep a copy.</div>
      </>}
    </div>
    {naming ? <SocialCollectionNameSheet busy={busy} onSave={make} onClose={() => setNaming(false)} /> : null}
  </div>;
}

// One collection (or All saved): its posts in a grid. Yours: share it,
// rename it, delete it. Someone else's: who made it, and Save a copy.
function SocialCollectionPage({ which, onBack, onOpen, onToast, chats, photos, onSend, onChanged }) {
  const [data, setData] = useStateH40(null);
  const [err, setErr] = useStateH40("");
  const [more, setMore] = useStateH40(false);
  const [naming, setNaming] = useStateH40(false);
  const [sharing, setSharing] = useStateH40(false);
  const [busy, setBusy] = useStateH40(false);
  useHellooBackLayer(true, onBack);
  const all = Boolean(which && which.all);
  const load = () => (all
    ? socialApi.myActivity("saved").then((r) => setData({ collection: { name: "All saved", emoji: "", mine: true, all: true }, posts: (r.items || []).map((x) => x.post) }))
    : socialApi.collection(which.id).then((r) => setData(r))).catch((e) => setErr((e && e.message) || "Couldn't open it."));
  useEffectH40(() => { load(); }, [which && which.id]);
  const c = data && data.collection;
  const posts = (data && data.posts) || [];
  const edit = (body, said) => { setBusy(true); socialApi.editCollection(c.id, body).then((r) => { setData((d) => Object.assign({}, d, { collection: Object.assign({}, d.collection, r.collection) })); if (said) onToast(said); if (onChanged) onChanged(); }).catch((e) => onToast((e && e.message) || "Couldn't do that.")).finally(() => { setBusy(false); setNaming(false); }); };
  const copy = () => { setBusy(true); socialApi.copyCollection(c.id).then((r) => { onToast(`Saved as ${r.collection.name} · in your Saved`); if (onChanged) onChanged(); }).catch((e) => onToast((e && e.message) || "Couldn't save it.")).finally(() => setBusy(false)); };
  const drop = () => { setMore(false); socialApi.dropCollection(c.id).then(() => { onToast(`${c.name} deleted · the posts stay saved`); if (onChanged) onChanged(); onBack(); }).catch((e) => onToast((e && e.message) || "Couldn't delete it.")); };
  const head = <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "calc(10px + env(safe-area-inset-top, 0px)) 14px 8px" }}><NavBackButton onClick={onBack} /><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 19, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay, letterSpacing: -0.3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{c ? `${c.emoji ? `${c.emoji} ` : ""}${c.name}` : "Saved"}</b>{c ? <span style={{ fontSize: 12, color: T.inkSoft, display: "flex", alignItems: "center", gap: 5 }}>{posts.length} {posts.length === 1 ? "post" : "posts"}{c.mine && !c.all ? <> · {c.shared ? <><SxGlobe size={12} /> shared</> : <><SxLock size={12} /> only you</>}</> : null}{c.owner ? <> · by {c.owner.handle || c.owner.name}</> : null}</span> : null}</span>{c && c.mine && !c.all ? <><HellooRoundButton Icon={HlShare} label="Share" onClick={() => setSharing(true)} /><HellooRoundButton Icon={SxMore} label="More" onClick={() => setMore(true)} /></> : null}</div>;
  return <div data-testid="social-collection" style={{ position: "absolute", inset: 0, zIndex: 47, background: HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody }}>
    {head}
    {c && !c.mine ? <div style={{ padding: "2px 14px 10px" }}><HellooPrimary disabled={busy} onClick={copy}>{busy ? "Saving…" : "Save a copy to my Saved"}</HellooPrimary></div> : null}
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", paddingBottom: 40 }}>
      {data === null ? <SocialNote title={err ? "Couldn't open it" : "Loading…"} text={err} />
        : posts.length === 0 ? <SocialNote title="Nothing in here yet" text={c && c.mine ? "Tap the bookmark on a reel or post, then pick this collection." : "Nothing here right now."} />
          : <SocialGrid posts={posts} onOpen={onOpen} />}
    </div>
    {more ? <HellooSheet label="Collection" onClose={() => setMore(false)} zIndex={72}><HellooCard>
      <HellooRow Icon={HlPencil} title="Rename" first onPress={() => { setMore(false); setNaming(true); }} />
      <HellooRow Icon={c.shared ? SxLock : SxGlobe} title={c.shared ? "Make it private" : "Let people with the link see it"} onPress={() => { setMore(false); edit({ shared: !c.shared }, c.shared ? "Only you see it now" : "Shared · people with the link can see it"); }} />
      <HellooRow Icon={HlTrash} title="Delete collection" danger color={T.negative} onPress={drop} />
    </HellooCard></HellooSheet> : null}
    {naming ? <SocialCollectionNameSheet title="Rename" start={c} busy={busy} onSave={(name, emoji) => edit({ name, emoji })} onClose={() => setNaming(false)} /> : null}
    {sharing ? <SocialCollectionShare c={c} count={posts.length} chats={chats} photos={photos} onSend={onSend} onToast={onToast} onShared={() => setData((d) => Object.assign({}, d, { collection: Object.assign({}, d.collection, { shared: true }) }))} onClose={() => setSharing(false)} /> : null}
  </div>;
}

// Send a collection to chats. Sending shares it (people with the link can
// see it); it can be made private again from the collection's menu.
function SocialCollectionShare({ c, count, chats, onSend, onToast, onShared, onClose }) {
  const [picked, setPicked] = useStateH40([]);
  const [q, setQ] = useStateH40("");
  const [busy, setBusy] = useStateH40(false);
  const link = socialCollectionLink(c.id);
  const text = `${c.emoji ? `${c.emoji} ` : "📁 "}${c.name} · ${count} saved ${count === 1 ? "post" : "posts"} on GLOOBAL Soocial\n${link}`;
  const nameOf = (x) => x.savedName || x.person.handle || x.person.name || "";
  const list = (chats || []).filter((x) => !q.trim() || nameOf(x).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 30);
  const flip = (id) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= 10 ? p : [...p, id]));
  const ensureShared = async () => { if (!c.shared) { await socialApi.editCollection(c.id, { shared: true }); if (onShared) onShared(); } };
  const send = async () => {
    if (!picked.length || busy || !onSend) return;
    setBusy(true);
    try { await ensureShared(); } catch (e) { setBusy(false); onToast((e && e.message) || "Couldn't share it."); return; }
    let sent = 0;
    for (const id of picked) { try { if (await onSend(id, text)) sent += 1; } catch (e) { /* next */ } }
    setBusy(false);
    onToast(sent ? `Sent to ${sent} ${sent === 1 ? "chat" : "chats"}` : "Couldn't send it right now.");
    if (sent) onClose();
  };
  const copy = async () => { try { await ensureShared(); await navigator.clipboard.writeText(link); onToast("Link copied · people with it can see this collection"); } catch (e) { onToast("Couldn't copy"); } };
  return <HellooSheet title={`Share ${c.name}`} onClose={onClose} zIndex={72}><div data-testid="social-collection-share" style={{ fontFamily: T.fontBody }}>
    <div style={{ fontSize: 12.5, color: T.inkSoft, lineHeight: 1.45, marginBottom: 10 }}>People you send it to can look through it and save a copy. Only GLOOBAL members can open it.</div>
    {(chats || []).length ? <><label style={{ display: "flex", alignItems: "center", gap: 8, background: T.surface, border: `1px solid ${T.line}`, borderRadius: 999, padding: "9px 14px" }}><HlSearch size={16} color={T.inkFaint} /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Send to…" style={{ flex: 1, minWidth: 0, border: "none", outline: "none", background: "none", fontSize: 14, color: T.ink, fontFamily: T.fontBody }} /></label>
      <div style={{ display: "flex", gap: 12, overflowX: "auto", padding: "12px 2px 4px", scrollbarWidth: "none" }}>{list.map((x) => { const on = picked.includes(x.id); return <button key={x.id} type="button" onClick={() => flip(x.id)} data-testid="social-collection-share-chat" aria-pressed={on} className="v2-tap" style={{ width: 64, flexShrink: 0, border: "none", background: "none", padding: 0, cursor: "pointer", display: "flex", flexDirection: "column", alignItems: "center", gap: 5, fontFamily: T.fontBody }}><span style={{ position: "relative", borderRadius: "50%", boxShadow: on ? `0 0 0 3px ${T.accent}` : "none" }}><HellooAvatar person={x.person} size={52} flag={false} />{on ? <span style={{ position: "absolute", right: -2, bottom: -2, width: 20, height: 20, borderRadius: "50%", background: T.accent, border: `2px solid ${T.surface}`, display: "flex", alignItems: "center", justifyContent: "center" }}><HlCheck size={11} color="#fff" strokeWidth={3} /></span> : null}</span><span style={{ fontSize: 11.5, fontWeight: 700, color: T.ink, maxWidth: 64, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{nameOf(x)}</span></button>; })}</div>
      <div style={{ marginTop: 10 }}><HellooPrimary disabled={!picked.length || busy} onClick={send}>{busy ? "Sending…" : picked.length ? `Send to ${picked.length}` : "Pick a chat"}</HellooPrimary></div></> : null}
    <button type="button" onClick={copy} data-testid="social-collection-copy-link" className="v2-tap" style={{ width: "100%", height: 46, marginTop: 10, borderRadius: 14, border: "none", background: T.surfaceAlt, color: T.ink, fontSize: 14, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Copy link</button>
  </div></HellooSheet>;
}

// ── A reel's full video ─────────────────────────────────────────────────
// Pick which of your videos a reel was cut from; people swipe across from
// the reel to watch all of it.
function SocialFullVideoPick({ current = "", onPick, onClose }) {
  const [list, setList] = useStateH40(null);
  useEffectH40(() => { socialApi.myVideos().then((r) => setList(r.videos || [])).catch(() => setList([])); }, []);
  return <HellooSheet title="Connect the full video" label="Full video" zIndex={75} onClose={onClose}><div data-testid="social-fullvideo-pick" style={{ fontFamily: T.fontBody }}>
    <div style={{ fontSize: 13, color: T.inkSoft, lineHeight: 1.45, marginBottom: 12 }}>People watching this reel swipe across to see the whole video.</div>
    {list === null ? <div style={{ padding: 16, textAlign: "center", color: T.inkFaint }}>Loading…</div>
      : !list.length ? <div style={{ padding: "10px 4px 14px", fontSize: 13.5, color: T.inkSoft }}>You haven't shared a video on this profile yet. Share it as a Video first, then connect it here.</div>
        : <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: "52vh", overflowY: "auto" }}>{list.map((v) => { const m = (v.media || [])[0]; const on = v.id === current; return <button key={v.id} type="button" data-testid="social-fullvideo-option" aria-pressed={on} onClick={() => onPick(on ? null : v)} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 12, padding: 8, borderRadius: 14, border: on ? `2px solid ${T.accent}` : `1px solid ${T.line || "rgba(0,0,0,0.08)"}`, background: HT.cardBg || T.surface, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><span style={{ width: 72, height: 48, borderRadius: HELLOO_THUMB_RADIUS, overflow: "hidden", background: "#000", flexShrink: 0 }}>{m ? <video src={socialMediaSrc(m)} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : null}</span><span style={{ flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 700, color: T.ink, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.caption || "A video"}<span style={{ display: "block", fontSize: 11.5, fontWeight: 600, color: T.inkFaint, marginTop: 2 }}>{socialAgo(v.at)}</span></span>{on ? <HlCheck size={18} color={T.accent} /> : null}</button>; })}</div>}
  </div></HellooSheet>;
}

// ── My activity ─────────────────────────────────────────────────────────
// What you liked, commented on, reposted and saved, and where you were
// mentioned: one row of choices across the top, the list below.
var SOCIAL_MINE_KINDS = [["likes", SxHeart, "Likes"], ["comments", SxComment, "Comments"], ["reposts", SxRepost, "Reposts"], ["saved", SxSave, "Saved"], ["mentions", SxAt, "Mentions"]];
function SocialMyActivity({ list, setList, photos, act, onBack }) {
  const [type, setType] = useStateH40((list && list.type) || "likes");
  const [err, setErr] = useStateH40("");
  useEffectH40(() => {
    let live = true; setErr("");
    if (!list || list.type !== type) setList(null);
    socialApi.myActivity(type).then((r) => { if (live) setList({ type, items: r.items || [] }); }).catch((e) => live && setErr((e && e.message) || "Couldn't load it."));
    return () => { live = false; };
  }, [type]);
  const items = list && list.type === type ? list.items : null;
  const empty = { likes: "Posts you like show up here.", comments: "Posts you comment on show up here, with what you said.", reposts: "What you share again to your followers shows up here.", saved: "Tap the bookmark on a post or reel to keep it here. Only you see this.", mentions: "When someone mentions you in a post or a comment, it shows up here." }[type];
  const thumb = (post) => { const m = (post.media || [])[0]; const src = m ? socialMediaSrc(m) : ""; return <span style={{ position: "relative", width: 56, height: 56, borderRadius: 12, overflow: "hidden", background: T.surfaceSunk || T.surfaceAlt, flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center" }}>{src ? (m.kind === "video" ? <video src={src} muted playsInline preload="metadata" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <img src={src} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />) : <SxPost size={20} color={T.inkFaint} />}{m && m.kind === "video" ? <span style={{ position: "absolute", right: 3, bottom: 3, display: "flex" }}>{post.format === "reel" ? <SxReels size={13} color="#fff" /> : <SxVideo size={13} color="#fff" />}</span> : null}</span>; };
  const line = (it) => {
    const q = (t) => `“${t.length > 80 ? `${t.slice(0, 80)}…` : t}”`;
    if (type === "comments") return <>You: <span style={{ color: T.ink }}>{q(it.text || "")}</span></>;
    if (type === "mentions") return <><b style={{ color: T.ink }}>{(it.by && (it.by.handle || it.by.name)) || "Someone"}</b> mentioned you {it.where === "comment" ? <>in a comment: <span style={{ color: T.ink }}>{q(it.text || "")}</span></> : "in a post"}</>;
    return it.post.caption ? (it.post.caption.length > 80 ? `${it.post.caption.slice(0, 80)}…` : it.post.caption) : ({ reel: "A reel", video: "A video" }[it.post.format] || "A post");
  };
  return <div data-testid="social-mine" style={{ position: "absolute", inset: 0, zIndex: 44, background: HT.screenBg && HT.screenBg.startsWith("#") ? HT.screenBg : T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody }}>
    <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "calc(10px + env(safe-area-inset-top, 0px)) 14px 6px" }}><NavBackButton onClick={onBack} /><b style={{ fontSize: 20, fontWeight: 900, color: T.ink, fontFamily: T.fontDisplay, letterSpacing: -0.3 }}>My activity</b></div>
    <div data-testid="social-mine-kinds" role="tablist" style={{ display: "flex", justifyContent: "space-between", gap: 8, overflowX: "auto", padding: "6px 14px 12px", scrollbarWidth: "none", flexShrink: 0 }}>{SOCIAL_MINE_KINDS.map(([k, Icon, label]) => <button key={k} type="button" role="tab" aria-selected={type === k} data-testid={`social-mine-${k}`} aria-label={label} title={label} onClick={() => setType(k)} className="v2-tap" style={{ flexShrink: 0, display: "flex", alignItems: "center", justifyContent: "center", width: 54, height: 44, padding: 0, borderRadius: 999, border: "none", cursor: "pointer", background: type === k ? T.ink : (HT.cardBg || T.surface), color: type === k ? (T.bg || "#fff") : T.ink, boxShadow: type === k ? "none" : (HT.cardShadow ?? T.shadowCard), fontSize: 13.5, fontWeight: 800, fontFamily: T.fontBody }}><Icon size={21} color="currentColor" fill={type === k && (k === "likes" || k === "saved") ? "currentColor" : "none"} /></button>)}</div>
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 0 40px" }}>
      {items === null ? <SocialNote title={err ? "Couldn't load it" : "Loading…"} text={err} />
        : items.length === 0 ? <SocialNote title="Nothing yet" text={empty} />
          : <div style={{ margin: "0 14px", borderRadius: 20, background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, overflow: "hidden" }}>{items.map((it, i) => <button key={`${it.post.id}-${i}`} type="button" data-testid="social-mine-row" onClick={() => act.open(it.post)} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "11px 14px", border: "none", borderTop: i ? `1px solid ${T.line || "rgba(0,0,0,0.06)"}` : "none", background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}>
            {thumb(it.post)}
            <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}><span style={{ minWidth: 0, overflow: "hidden" }}><SocialName card={it.post.author} size={13.5} /></span><span style={{ flexShrink: 0, fontSize: 11.5, color: T.inkFaint }}>· {socialAgo(it.at)}</span></span><span style={{ display: "block", fontSize: 13, color: T.inkSoft, lineHeight: 1.4, marginTop: 3, overflow: "hidden", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical" }}>{line(it)}</span></span>
            {type === "likes" ? <SxHeart size={18} color="#E11D48" fill="#E11D48" style={{ flexShrink: 0 }} /> : type === "saved" ? <SxSave size={18} color={T.ink} fill={T.ink} style={{ flexShrink: 0 }} /> : type === "reposts" ? <SxRepost size={18} color="#16A34A" style={{ flexShrink: 0 }} /> : null}
          </button>)}</div>}
    </div>
  </div>;
}

// ── Comments ────────────────────────────────────────────────────────────
function SocialComments({ post, photos, onCards, onCount, onClose, onToast, onMention }) {
  const [picked, setPicked] = useStateH40([]);
  const [list, setList] = useStateH40(null);
  const [text, setText] = useStateH40("");
  const [busy, setBusy] = useStateH40(false);
  useEffectH40(() => { socialApi.comments(post.id).then((r) => { setList(r.comments || []); onCards((r.comments || []).map((c) => c.author)); }).catch(() => setList([])); }, [post.id]);
  const send = () => {
    const t = text.trim(); if (!t || busy) return;
    setBusy(true);
    socialApi.comment(post.id, t, socialMentionsFor(picked, t)).then((r) => { setText(""); setPicked([]); setList((l) => { const next = [r.comment, ...(l || [])]; onCount(next.length); return next; }); }).catch((err) => onToast((err && err.message) || "Couldn't post that.")).then(() => setBusy(false));
  };
  const remove = (c) => socialApi.uncomment(c.id).then(() => setList((l) => { const next = (l || []).filter((x) => x.id !== c.id); onCount(next.length); return next; })).catch(() => onToast("Couldn't remove it."));
  return <HellooSheet title={list && list.length ? `${list.length} ${list.length === 1 ? "comment" : "comments"}` : "Comments"} onClose={onClose} zIndex={70}>
    <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 12, color: HT.free, fontWeight: 800, marginBottom: 10 }}><HlShield size={13} color={HT.free} />Every comment is from a GLOOBAL ID</div>
    {list === null ? <div style={{ padding: 18, textAlign: "center", color: T.inkFaint, fontSize: 13 }}>Loading…</div> : list.length === 0 ? <div style={{ padding: 18, textAlign: "center", color: T.inkSoft, fontSize: 13 }}>No comments yet. Say something kind.</div> : list.map((c) => <div key={c.id} data-testid="social-comment" style={{ display: "flex", gap: 10, padding: "8px 0" }}><SocialFace card={c.author} photos={photos} size={32} /><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "flex", alignItems: "center", gap: 6 }}><SocialName card={c.author} size={13} /><span style={{ fontSize: 11.5, color: T.inkFaint, flexShrink: 0 }}>{hellooWhen(c.at)}</span></span><span style={{ display: "block", fontSize: 13.5, color: T.ink, lineHeight: 1.4, marginTop: 2, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}><SocialCaption text={c.text} mentions={c.mentions} onMention={onMention} showTags /></span></span>{c.canDelete ? <button onClick={() => remove(c)} aria-label="Remove comment" className="v2-tap" style={{ border: "none", background: "none", padding: 4, cursor: "pointer", alignSelf: "flex-start" }}><HlTrash size={15} color={T.inkFaint} /></button> : null}</div>)}
    <div style={{ position: "sticky", bottom: 0, paddingTop: 4, background: T.bg }}><SocialMentionPick text={text} onText={setText} picked={picked} onPicked={setPicked} photos={photos} /><div style={{ display: "flex", gap: 8, alignItems: "center", paddingTop: 6 }}><input value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} onKeyDown={(e) => { if (e.key === "Enter") send(); }} placeholder="Add a comment" data-testid="social-comment-input" style={{ flex: 1, minWidth: 0, height: 46, borderRadius: 16, border: `1px solid ${T.line}`, background: T.surface, padding: "0 14px", fontSize: 14.5, color: T.ink, outline: "none", fontFamily: T.fontBody }} /><button onClick={send} disabled={!text.trim() || busy} aria-label="Post comment" className="v2-tap" style={{ width: 46, height: 46, borderRadius: "50%", border: "none", background: text.trim() ? T.gradButton : T.gradButtonDisabled, display: "flex", alignItems: "center", justifyContent: "center", cursor: text.trim() ? "pointer" : "default", flexShrink: 0 }}><HlSend size={19} color="#fff" /></button></div></div>
  </HellooSheet>;
}

// ── A new post ──────────────────────────────────────────────────────────
// What you can make: each opens the composer set up for it.
var SOCIAL_KINDS = [
  ["post", SxPost, "Post", "Up to 10 pictures"],
  ["reel", SxReels, "Reel", "A short video, up to 90 s"],
  ["video", SxVideo, "Video", "One video, up to 8 MB"],
  ["story", SxStory, "Status", "Gone after 24 hours"],
];
// A shop can also ask other shops (14 Dec): words only, answered in comments.
var SOCIAL_SHOP_KINDS = [...SOCIAL_KINDS, ["ask", SxComment, "Ask shops", "A question to other shops"]];
var SOCIAL_REEL_SECONDS = 90;
function socialVideoSeconds(file) {
  return new Promise((resolve) => { try { const v = document.createElement("video"); v.preload = "metadata"; const u = URL.createObjectURL(file); v.onloadedmetadata = () => { URL.revokeObjectURL(u); resolve(Number(v.duration) || 0); }; v.onerror = () => { URL.revokeObjectURL(u); resolve(0); }; v.src = u; } catch (e) { resolve(0); } });
}
function SocialComposer({ me, asName, status, kind: kindIn, onKind, onClose, onPosted, onToast, photos }) {
  const [mentionsPicked, setMentionsPicked] = useStateH40([]);
  // A reel: the full video it was cut from (optional).
  const [fullVid, setFullVid] = useStateH40(null);
  const [pickFull, setPickFull] = useStateH40(false);
  // A long video: its price (10 Dec).
  const [price, setPrice] = useStateH40({ mode: "free", perMinute: "", cap: "", price: "", accessHours: 0 });
  const kind = kindIn || (status ? "story" : "post");
  status = kind === "story";
  const [files, setFiles] = useStateH40([]);
  const [caption, setCaption] = useStateH40("");
  const [topic, setTopic] = useStateH40("");
  const [items, setItems] = useStateH40(null);
  const [tags, setTags] = useStateH40([]);
  const [busy, setBusy] = useStateH40("");
  const [err, setErr] = useStateH40("");
  const [popular, setPopular] = useStateH40([]);
  const pick = useRefH40(null);
  const used = socialTagsIn(caption);
  const ideas = [...new Set([...(SOCIAL_TAG_IDEAS[topic] || []), ...popular, ...(topic ? SOCIAL_TAG_IDEAS[""] : [])])].filter((t) => !used.includes(t)).slice(0, 12);
  const addTag = (t) => setCaption((c) => (socialTagsIn(c).length >= 10 ? c : `${c}${c && !/\s$/.test(c) ? " " : ""}#${t} `.slice(0, 2200)));
  const dropTag = (t) => setCaption((c) => c.replace(new RegExp(`\\s?#${t}(?![\\p{L}\\p{M}\\p{N}_])`, "giu"), ""));
  useEffectH40(() => { if (!status) socialApi.hashtags("").then((r) => setPopular((r.tags || []).map((x) => x.tag))).catch(() => {}); }, []);
  useEffectH40(() => { socialApi.myItems().then((r) => setItems(r.items || [])).catch(() => setItems([])); }, []);
  useEffectH40(() => () => files.forEach((f) => URL.revokeObjectURL(f.preview)), []);
  const onFiles = async (list) => {
    setErr("");
    const chosen = Array.from(list || []);
    const video = chosen.find((f) => /^video\//.test(f.type));
    const pics = chosen.filter((f) => /^image\//.test(f.type) && !/svg/.test(f.type));
    if (video && video.size > SOCIAL_VIDEO_MAX) { setErr("Videos can be up to 8 MB for now. Trim it and try again."); return; }
    if (status) {
      const one = video || pics[0];
      if (!one) { setErr("Pick one picture or one video."); return; }
      setFiles([{ file: one, kind: video ? "video" : "photo", preview: URL.createObjectURL(one) }]);
      return;
    }
    if (kind === "reel" || kind === "video") {
      if (!video) { setErr(kind === "reel" ? "A reel is a video. Pick one video." : "Pick one video."); return; }
      if (kind === "reel") { const sec = await socialVideoSeconds(video); if (sec > SOCIAL_REEL_SECONDS + 0.5) { setErr(`Reels are up to ${SOCIAL_REEL_SECONDS} seconds. Share it as a Video, or trim it.`); return; } }
      setFiles([{ file: video, kind: "video", preview: URL.createObjectURL(video) }]);
      return;
    }
    // A post: pictures. A video picked here goes to Video.
    if (video && !pics.length) { if (onKind) onKind("video"); setFiles([{ file: video, kind: "video", preview: URL.createObjectURL(video) }]); return; }
    if (!pics.length) { setErr("Pick pictures."); return; }
    setFiles((cur) => [...cur.filter((f) => f.kind === "photo"), ...pics.map((f) => ({ file: f, kind: "photo", preview: URL.createObjectURL(f) }))].slice(0, 10));
  };
  const share = async () => {
    if (!files.length || busy) return;
    setErr("");
    const priceErr = kind === "video" ? socialPayEditorError(price) : "";
    if (priceErr) { setErr(priceErr); return; }
    try {
      const ids = [];
      for (let i = 0; i < files.length; i += 1) {
        setBusy(files.length > 1 ? `Sending ${i + 1} of ${files.length}…` : "Sending…");
        const f = files[i];
        const data = f.kind === "video" ? await socialReadFile(f.file) : await socialShrinkPhoto(f.file);
        const r = await socialApi.upload(data);
        ids.push(r.id);
      }
      setBusy("Posting…");
      const vfile = kind === "video" ? (files.find((f) => f.kind === "video") || {}).file : null;
      const duration = vfile ? Math.round(await socialVideoSeconds(vfile)) || 0 : 0;
      const r = await socialApi.post(status ? { media: ids, caption: caption.trim(), story: true } : Object.assign({ media: ids, caption: caption.trim(), topic, tags, mentions: socialMentionsFor(mentionsPicked, caption) }, kind === "reel" || kind === "video" ? Object.assign({ format: kind }, kind === "reel" && fullVid ? { fullVideo: fullVid.id } : {}, kind === "video" ? { pay: socialPayFromEditor(price), duration } : {}) : {}));
      onPosted(r.post);
    } catch (e) {
      setErr((e && e.message) || "Couldn't post that. Try again.");
      setBusy("");
    }
  };
  return <div data-testid="social-composer" style={{ position: "absolute", inset: 0, zIndex: 80, background: HT.screenBg || T.bg, display: "flex", flexDirection: "column", fontFamily: T.fontBody }}>
    <HellooTop left={<HellooRoundButton Icon={HlX} label="Close" onClick={onClose} size={38} />} title={{ post: "New post", reel: "New reel", video: "New video", story: "New status" }[kind]} subtitle={status ? `${asName || me.name} · gone after 24 hours` : (asName || me.name)} />
    {onKind ? <div role="tablist" aria-label="What to make" data-testid="social-kinds" style={{ display: "flex", gap: 6, margin: "0 16px 12px", padding: 4, borderRadius: 18, background: T.surfaceAlt, flexShrink: 0 }}>{SOCIAL_KINDS.map(([k, Icon, label]) => { const on = k === kind; return <button key={k} role="tab" aria-selected={on} onClick={() => { if (k === kind) return; setFiles([]); setErr(""); onKind(k); }} data-testid={`social-kind-${k}`} className="v2-tap" style={{ flex: 1, minWidth: 0, height: 52, borderRadius: 14, border: "none", background: on ? (HT.cardBg || T.surface) : "transparent", boxShadow: on ? T.shadowCard : "none", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 3, cursor: "pointer", fontFamily: T.fontBody, padding: 0 }}><Icon size={19} color={on ? T.accent : T.inkSoft} /><span style={{ fontSize: 11.5, fontWeight: 800, color: on ? T.ink : T.inkSoft }}>{label}</span></button>; })}</div> : null}
    <div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 16px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
      <input ref={pick} type="file" accept={kind === "post" ? "image/jpeg,image/png,image/webp" : kind === "story" ? "image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" : "video/mp4,video/webm,video/quicktime"} multiple={kind === "post"} onChange={(e) => { onFiles(e.target.files); e.target.value = ""; }} style={{ display: "none" }} data-testid="social-file" />
      {/* (10 Dec) What you want to say comes first, then the pictures — the
          way the post itself now reads. */}
      <HellooCard style={{ padding: 14 }}><textarea value={caption} onChange={(e) => setCaption(e.target.value.slice(0, 2200))} placeholder={status ? "Add a line (if you like)" : "Say something… #hashtags, @ to mention"} rows={status ? 2 : 3} data-testid="social-caption" style={{ width: "100%", boxSizing: "border-box", border: "none", outline: "none", resize: "none", background: "transparent", minHeight: status ? undefined : 200, display: "block", fontSize: 15, color: T.ink, fontFamily: T.fontBody, lineHeight: 1.45 }} />{status ? null : <SocialMentionPick text={caption} onText={(v) => setCaption(v.slice(0, 2200))} picked={mentionsPicked} onPicked={setMentionsPicked} photos={photos} />}</HellooCard>
      {files.length === 0 ? <button onClick={() => pick.current && pick.current.click()} className="v2-tap" style={{ height: status ? 240 : 150, borderRadius: 24, border: `2px dashed ${T.line}`, background: HT.cardBg || T.surface, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 10, cursor: "pointer", fontFamily: T.fontBody, flexShrink: 0 }}><span style={{ width: 64, height: 64, borderRadius: 22, background: T.accentSoft, display: "flex", alignItems: "center", justifyContent: "center" }}>{(() => { const K = SOCIAL_KINDS.find((x) => x[0] === kind) || SOCIAL_KINDS[0]; const I = K[1]; return <I size={30} color={T.accent} />; })()}</span><span style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>{{ post: "Pick pictures", reel: "Pick a short video", video: "Pick a video", story: "A picture or a short video" }[kind]}</span><span style={{ fontSize: 12.5, color: T.inkSoft }}>{{ post: "Up to 10 pictures", reel: `Up to ${SOCIAL_REEL_SECONDS} seconds · 8 MB`, video: "One video up to 8 MB", story: "One picture · or one video up to 8 MB · gone after 24 hours" }[kind]}</span></button>
        : <div style={{ display: "flex", gap: 8, overflowX: "auto", scrollbarWidth: "none", flexShrink: 0 }}>{files.map((f, i) => <span key={f.preview} style={{ position: "relative", flex: files.length === 1 ? "1 0 100%" : "0 0 150px", height: files.length === 1 ? 300 : 190, borderRadius: HELLOO_MEDIA_RADIUS, overflow: "hidden", background: "#000" }}>{f.kind === "video" ? <video src={f.preview} muted playsInline autoPlay loop style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <img src={f.preview} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />}<button onClick={() => setFiles((cur) => cur.filter((_, j) => j !== i))} aria-label="Remove" className="v2-tap" style={{ position: "absolute", right: 8, top: 8, width: 30, height: 30, borderRadius: "50%", border: "none", background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlX size={15} color="#fff" /></button></span>)}{!status && files[0].kind === "photo" && files.length < 10 ? <button onClick={() => pick.current && pick.current.click()} aria-label="Add pictures" className="v2-tap" style={{ flex: "0 0 90px", height: files.length === 1 ? 300 : 190, borderRadius: HELLOO_MEDIA_RADIUS, border: `2px dashed ${T.line}`, background: "transparent", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer" }}><HlPlus size={24} color={T.inkSoft} /></button> : null}</div>}
      {status ? <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: T.inkSoft, lineHeight: 1.4 }}><HlShield size={15} color={HT.free} style={{ flexShrink: 0 }} />Only the people who follow you and the people you follow see your status.</div> : null}
      {kind === "reel" ? <button type="button" data-testid="social-compose-fullvideo" onClick={() => setPickFull(true)} className="v2-tap" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 14px", borderRadius: 16, border: "none", background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><SxVideo size={20} color={T.accent} /><span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 14, color: T.ink }}>{fullVid ? "Full video connected" : "Connect the full video"}</b><span style={{ display: "block", fontSize: 12.5, color: T.inkSoft, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{fullVid ? (fullVid.caption || "Your video") : "If this reel is from a longer video of yours"}</span></span><HlChevron size={17} color={T.inkFaint} /></button> : null}
      {pickFull ? <SocialFullVideoPick current={fullVid ? fullVid.id : ""} onPick={(v) => { setFullVid(v); setPickFull(false); }} onClose={() => setPickFull(false)} /> : null}
      {kind === "video" ? <SocialPriceEditor value={price} onChange={setPrice} /> : null}
      {status ? null : <><div><div style={{ fontSize: 13, fontWeight: 800, color: T.inkSoft, marginBottom: 8 }}>Topic</div><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{SOCIAL_TOPICS.map(([k, e, l]) => <button key={k} onClick={() => setTopic((t) => (t === k ? "" : k))} aria-pressed={topic === k} className="v2-tap" style={{ padding: "8px 12px", borderRadius: 14, border: "none", background: topic === k ? T.accentSoft : T.surfaceAlt, color: topic === k ? T.accent : T.inkSoft, boxShadow: topic === k ? `inset 0 0 0 1.5px ${T.accent}` : "none", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>{e} {l}</button>)}</div></div>
      <div data-testid="social-hashtags"><div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 800, color: T.inkSoft, marginBottom: 2 }}><SxHash size={14} color={T.inkSoft} />Hashtags<span style={{ flex: 1 }} /><span style={{ fontWeight: 700, color: T.inkFaint }}>{used.length} of 10</span></div><div style={{ fontSize: 12, color: T.inkSoft, marginBottom: 8, lineHeight: 1.4 }}>People find your post by these. Tap to add, or type your own with # in the text.</div>
        {used.length ? <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 8 }}>{used.map((t) => <SocialChip key={t} on onClick={() => dropTag(t)} label={`Remove #${t}`}>#{t}<HlX size={13} color={T.accent} /></SocialChip>)}</div> : null}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{ideas.map((t) => <SocialChip key={t} onClick={() => addTag(t)} testid={`social-idea-${t}`}>#{t}</SocialChip>)}</div></div>
      {items && items.length ? <div><div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 800, color: T.inkSoft, marginBottom: 8 }}><SxTag size={14} color={T.inkSoft} />Sell from this post</div><div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{items.map((it) => { const on = tags.includes(it.id); return <button key={it.id} onClick={() => setTags((t) => (on ? t.filter((x) => x !== it.id) : [...t, it.id].slice(0, 5)))} aria-pressed={on} className="v2-tap" style={{ padding: "8px 12px", borderRadius: 14, border: "none", background: on ? T.accentSoft : T.surfaceAlt, color: on ? T.accent : T.ink, boxShadow: on ? `inset 0 0 0 1.5px ${T.accent}` : "none", fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody, maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{it.title} · {hellooMoneyText(it.price, it.currency)}</button>; })}</div></div> : null}</>}
      {err ? <div role="alert" style={{ fontSize: 13, color: T.negative, fontWeight: 700 }}>{err}</div> : null}
    </div>
    <div style={{ padding: "10px 16px calc(14px + env(safe-area-inset-bottom, 0px))" }}><HellooPrimary onClick={share} disabled={!files.length || Boolean(busy)}>{busy || (status ? "Share for 24 hours" : { post: "Share post", reel: "Share reel", video: "Share video" }[kind])}</HellooPrimary></div>
  </div>;
}
