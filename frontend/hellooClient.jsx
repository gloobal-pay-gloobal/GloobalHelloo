// frontend/hellooClient.jsx
//
// Helloo talking to the real GLOOBAL API: the /api/helloo routes, the live
// socket, push, voice notes, and the adapters that turn what the server
// sends into the shapes the screens draw.
//
// Everything rides on Gloobal's own client (gloobalApiClient, the session
// store, the sliding token), which is in this bundle because Helloo is
// built on top of Gloobal's. Same ID, same PIN, same token.
import { useState as useStateH11, useEffect as useEffectH11, useRef as useRefH11 } from "react";

var HELLOO_SITE = "https://gloobalhelloo.netlify.app";
var HELLOO_GLOOBAL_SITE = "https://gloobalv3.netlify.app";

// ── Sides ───────────────────────────────────────────────────────────────
//
// One GLOOBAL account can use Helloo as the person or as a shop it runs.
// The side in use is remembered per account on this phone and sent with
// every Helloo request as ?as= : "self", or the shop's account id. Empty
// means nothing was chosen (an account with no shop never chooses).
var HELLOO_FACE_KEY = "helloo.face";
var hellooFaceNow = { account: "", as: "" };
function hellooFaceLoad(accountId) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(HELLOO_FACE_KEY) || "null"); } catch (e) { /* private window */ }
  hellooFaceNow = saved && accountId && saved.account === accountId && typeof saved.as === "string" ? { account: accountId, as: saved.as } : { account: accountId || "", as: "" };
  return hellooFaceNow.as;
}
function hellooFaceSave(accountId, as) {
  hellooFaceNow = { account: accountId || "", as: as || "" };
  try { localStorage.setItem(HELLOO_FACE_KEY, JSON.stringify(hellooFaceNow)); } catch (e) { /* private window */ }
}
function hellooAs(path) {
  const as = hellooFaceNow.as;
  return as ? `${path}${path.indexOf("?") === -1 ? "?" : "&"}as=${encodeURIComponent(as)}` : path;
}
var hellooHttp = {
  get: (path, options) => gloobalApiClient.get(hellooAs(path), options),
  post: (path, body, options) => gloobalApiClient.post(hellooAs(path), body, options),
  put: (path, body, options) => gloobalApiClient.put(hellooAs(path), body, options)
};
// When a shop takes calls, in a few words: "Calls 10:00–18:00".
function hellooCallsText(calls) {
  if (!calls || calls.mode === "always") return "Always";
  return calls.mode === "off" ? "Off" : `${calls.from}–${calls.to}`;
}

// Business chat (server/lib/hellooBusiness.js). The owner works on the
// shop's side (?as=, added by hellooHttp); a team member names the shop
// (?shop=) from their own side.
function hellooBizPath(path, shop) { return shop ? `${path}${path.indexOf("?") === -1 ? "?" : "&"}shop=${encodeURIComponent(shop)}` : path; }
var hellooBizApi = {
  get: (shop) => (shop ? gloobalApiClient.get(hellooBizPath("/api/helloo/business", shop)) : hellooHttp.get("/api/helloo/business")),
  save: (changes) => hellooHttp.put("/api/helloo/business", changes),
  newKey: () => hellooHttp.post("/api/helloo/business/key", {}),
  signingSecret: () => hellooHttp.get("/api/helloo/business/signing-secret"),
  test: () => hellooHttp.post("/api/helloo/business/test", {}),
  addTeam: (gloobalId) => hellooHttp.post("/api/helloo/business/team", { gloobalId }),
  removeTeam: (userId) => gloobalApiClient.delete(hellooAs(`/api/helloo/business/team/${encodeURIComponent(userId)}`)),
  teams: () => gloobalApiClient.get("/api/helloo/business/teams"),
  inbox: (state, shop) => { const p = `/api/helloo/business/inbox${state ? `?state=${state}` : ""}`; return shop ? gloobalApiClient.get(hellooBizPath(p, shop)) : hellooHttp.get(p); },
  chat: (id, shop) => { const p = `/api/helloo/business/chats/${encodeURIComponent(id)}`; return shop ? gloobalApiClient.get(hellooBizPath(p, shop)) : hellooHttp.get(p); },
  act: (id, what, body, shop) => { const p = `/api/helloo/business/chats/${encodeURIComponent(id)}/${what}`; return shop ? gloobalApiClient.post(hellooBizPath(p, shop), body || {}) : hellooHttp.post(p, body || {}); }
};

var hellooApi = {
  // Who this account can be here. Asked without a side, so a stale one
  // can never lock the account out of finding its sides again.
  faces: () => gloobalApiClient.get("/api/helloo/faces"),
  saveCalls: (calls) => hellooHttp.put("/api/helloo/faces/calls", calls),
  contacts: () => hellooHttp.get("/api/helloo/contacts"),
  lookup: (id, face) => hellooHttp.get(`/api/helloo/people/lookup?id=${encodeURIComponent(id)}${face ? `&face=${face}` : ""}`),
  photos: (ids) => hellooHttp.post("/api/helloo/photos", { ids }),
  chats: () => hellooHttp.get("/api/helloo/chats"),
  open: (withId, face) => hellooHttp.post("/api/helloo/chats", face ? { with: withId, face } : { with: withId }),
  messages: (chatId, before) =>
    hellooHttp.get(`/api/helloo/chats/${encodeURIComponent(chatId)}/messages?limit=50${before ? `&before=${encodeURIComponent(before)}` : ""}`),
  send: (chatId, body) =>
    hellooHttp.post(`/api/helloo/chats/${encodeURIComponent(chatId)}/messages`, body, { timeoutMs: GLOOBAL_API_COLD_START_TIMEOUT_MS }),
  read: (chatId) => hellooHttp.post(`/api/helloo/chats/${encodeURIComponent(chatId)}/read`, {}),
  voice: (messageId) => hellooHttp.get(`/api/helloo/voice/${encodeURIComponent(messageId)}`),
  media: (messageId) => hellooHttp.get(`/api/helloo/media/${encodeURIComponent(messageId)}`, { timeoutMs: 120e3 }),
  chatMedia: (chatId) => hellooHttp.get(`/api/helloo/chats/${encodeURIComponent(chatId)}/media`),
  takeBack: (messageId) => hellooHttp.post(`/api/helloo/messages/${encodeURIComponent(messageId)}/takeback`, {}),
  saved: (messageId) => hellooHttp.post(`/api/helloo/messages/${encodeURIComponent(messageId)}/saved`, {}),
  prefs: (chatId, prefs) => hellooHttp.post(`/api/helloo/chats/${encodeURIComponent(chatId)}/prefs`, prefs),
  clear: (chatId) => hellooHttp.post(`/api/helloo/chats/${encodeURIComponent(chatId)}/clear`, {}),
  // One move in a chat game, on the board version it was made on:
  // { cell } tic-tac-toe, { col } Connect Four, { action, token } Ludo.
  gameMove: (messageId, body, version) => hellooHttp.post(`/api/helloo/messages/${encodeURIComponent(messageId)}/game`, Object.assign({}, body, { version })),
  // Word of the day. tz: the phone's minutes ahead of UTC.
  wordToday: (tz) => hellooHttp.get(`/api/helloo/word?tz=${encodeURIComponent(tz)}`),
  wordGuess: (guess, tz) => hellooHttp.post("/api/helloo/word/guess", { guess, tz }),
  // Your own secret part of a game: your Bingo card, your fleet, your word.
  gameMine: (messageId) => hellooHttp.get(`/api/helloo/messages/${encodeURIComponent(messageId)}/game/mine`),
  // Chess ratings: your own, and a leaderboard ("friends", "group" with its
  // id, or "everyone").
  compete: () => hellooHttp.get("/api/helloo/compete/chess"),
  competeBoard: (ring, groupId) => hellooHttp.get(`/api/helloo/compete/chess/board?ring=${encodeURIComponent(ring || "friends")}${groupId ? `&group=${encodeURIComponent(groupId)}` : ""}`),
  // Sudoku and Emoji movie, played alone; every move checked by the server.
  sudoku: (tz, level) => hellooHttp.get(`/api/helloo/sudoku?tz=${encodeURIComponent(tz)}&level=${encodeURIComponent(level || "easy")}`),
  sudokuMove: (body) => hellooHttp.post("/api/helloo/sudoku/move", body),
  emoji: (tz) => hellooHttp.get(`/api/helloo/emoji?tz=${encodeURIComponent(tz)}`),
  emojiAnswer: (tz, index, option) => hellooHttp.post("/api/helloo/emoji/answer", { tz, index, option }),
  // The four daily puzzles (screens/Puzzles.jsx).
  puzzles: (tz) => hellooHttp.get(`/api/helloo/puzzles?tz=${encodeURIComponent(tz)}`),
  puzzle: (kind, tz) => hellooHttp.get(`/api/helloo/puzzle/${encodeURIComponent(kind)}?tz=${encodeURIComponent(tz)}`),
  puzzleSolve: (kind, body) => hellooHttp.post(`/api/helloo/puzzle/${encodeURIComponent(kind)}/solve`, body),
  orderStatus: (messageId, status) => hellooHttp.post(`/api/helloo/messages/${encodeURIComponent(messageId)}/order`, { status }),
  remove: (messageId, everyone) => hellooHttp.post(`/api/helloo/messages/${encodeURIComponent(messageId)}/delete`, { everyone: Boolean(everyone) }),
  presence: (accountId) => hellooHttp.get(`/api/helloo/people/${encodeURIComponent(accountId)}/presence`),
  block: (accountId, blocked) => hellooHttp.post("/api/helloo/block", { accountId, blocked }),
  blocked: () => hellooHttp.get("/api/helloo/blocked"),
  reach: () => hellooHttp.get("/api/helloo/reach"),
  saveReach: (prices) => hellooHttp.put("/api/helloo/reach", prices),
  allow: (accountId, allowed) => hellooHttp.post("/api/helloo/reach/allow", { accountId, allowed }),
  // Who can reach me, just for one person: "free" | "pay" (price 1–7, or
  // none for the usual one) | "never".
  reachPerson: (accountId, mode, price) => hellooHttp.put(`/api/helloo/reach/people/${encodeURIComponent(accountId)}`, price ? { mode, price } : { mode }),
  // The shops a person chose to show on their personal profile.
  personShops: (accountId) => hellooHttp.get(`/api/helloo/people/${encodeURIComponent(accountId)}/shops`),
  // Show the shop you are acting as on your personal profile, or not.
  saveShow: (show) => hellooHttp.put("/api/helloo/faces/show", { show }),
  // Take somebody out of your contacts until you pay or chat again.
  hideContact: (accountId, hidden) => hellooHttp.post("/api/helloo/contacts/hide", { accountId, hidden }),
  // Saved for you as a person: it shows on your personal side and every shop.
  saveContact: (accountId, saved, name) => hellooHttp.post("/api/helloo/contacts/save", Object.assign({ accountId, saved }, typeof name === "string" ? { name } : {})),
  // A private chat both keep: release it once for them (your PIN), and
  // open one released for you (your PIN, within ten minutes).
  releaseChat: (chatId, pin) => hellooHttp.post(`/api/helloo/chats/${encodeURIComponent(chatId)}/release`, { pin }),
  openReleased: (chatId, pin) => hellooHttp.post(`/api/helloo/chats/${encodeURIComponent(chatId)}/release/open`, { pin }),
  reachCard: (accountId) => hellooHttp.get(`/api/helloo/people/${encodeURIComponent(accountId)}/reach`),
  ask: (to, text, kind) => hellooHttp.post("/api/helloo/asks", { to, text, kind: kind || "message" }),
  asks: () => hellooHttp.get("/api/helloo/asks"),
  answerAsk: (id, action, price) => hellooHttp.post(`/api/helloo/asks/${encodeURIComponent(id)}`, price ? { action, price } : { action }),
  earnings: (month) => hellooHttp.get(`/api/helloo/earnings${month ? `?month=${encodeURIComponent(month)}` : ""}`),
  together: (accountId) => hellooHttp.get(`/api/helloo/people/${encodeURIComponent(accountId)}/together`),
  // paid: { minutes, reachRef } for a call someone charges for.
  startCall: (to, video, face, paid) => hellooHttp.post("/api/helloo/calls", Object.assign({ to, video: Boolean(video) }, face ? { face } : {}, paid || {})),
  calls: () => hellooHttp.get("/api/helloo/calls"),
  activeCall: () => hellooHttp.get("/api/helloo/calls/active"),
  // "I have looked at my calls": the missed ones stop counting on the icon.
  // Both asked without a side: the icon counts every side of the person
  // (personal and each shop), and "calls looked at" is the person's, so
  // the server and this phone count the same way (audit C4).
  callsSeen: () => gloobalApiClient.post("/api/helloo/calls/seen", {}),
  badge: () => gloobalApiClient.get("/api/helloo/badge"),
  callAction: (id, action) => hellooHttp.post(`/api/helloo/calls/${encodeURIComponent(id)}/${action}`, {}),
  // Groups and announcement groups (server lib/hellooGroups.js). People
  // who know you are added; anyone else is invited.
  groupCreate: (kind, name, people, about) => hellooHttp.post("/api/helloo/groups", { kind, name, people: people || [], about: about || "" }),
  group: (chatId) => hellooHttp.get(`/api/helloo/groups/${encodeURIComponent(chatId)}`),
  groupEdit: (chatId, fields) => hellooHttp.put(`/api/helloo/groups/${encodeURIComponent(chatId)}`, fields),
  groupAdd: (chatId, people) => hellooHttp.post(`/api/helloo/groups/${encodeURIComponent(chatId)}/people`, { people }),
  groupRemove: (chatId, accountId) => hellooHttp.post(`/api/helloo/groups/${encodeURIComponent(chatId)}/remove`, { accountId }),
  groupAdmin: (chatId, accountId, admin) => hellooHttp.post(`/api/helloo/groups/${encodeURIComponent(chatId)}/admin`, { accountId, admin: Boolean(admin) }),
  groupLeave: (chatId) => hellooHttp.post(`/api/helloo/groups/${encodeURIComponent(chatId)}/leave`, {}),
  groupInvites: () => hellooHttp.get("/api/helloo/groups/invites"),
  groupJoin: (chatId) => hellooHttp.post(`/api/helloo/groups/${encodeURIComponent(chatId)}/join`, {}),
  groupDecline: (chatId) => hellooHttp.post(`/api/helloo/groups/${encodeURIComponent(chatId)}/decline`, {}),
  groupUninvite: (chatId, accountId) => hellooHttp.post(`/api/helloo/groups/${encodeURIComponent(chatId)}/uninvite`, { accountId })
};

// "Last seen today at 14:05" / "yesterday at 21:10" / "12 Oct".
function hellooLastSeenText(at) {
  if (!at) return "";
  const d = new Date(at);
  if (Number.isNaN(d.getTime())) return "";
  const day = hellooDayLabel(d);
  const clock = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  if (day === "Today") return `last seen today at ${clock}`;
  if (day === "Yesterday") return `last seen yesterday at ${clock}`;
  return `last seen ${day}`;
}

// A short line for a quoted or previewed message.
function hellooPreviewOf(m) {
  if (!m) return "";
  if (m.kind === "deleted") return "This message was deleted";
  if (m.kind === "voice") return `Voice note · ${Math.round((m.voice && m.voice.seconds) || m.seconds || 0)}s`;
  if (m.kind === "photo") return m.text ? `Photo · ${m.text}` : "Photo";
  if (m.kind === "sticker") return "Sticker";
  if (m.kind === "post") return m.post && m.post.author ? `Shared a post by ${m.post.author}` : "Shared a post";
  if (m.kind === "video") return m.text ? `Video · ${m.text}` : "Video";
  if (m.kind === "payment") return "Payment on GLOOBAL";
  if (m.kind === "order") { const n = ((m.order && m.order.items) || []).reduce((t, l) => t + (Number(l.qty) || 0), 0); return `Order · ${n} ${n === 1 ? "thing" : "things"}`; }
  return String(m.text || "").replace(/\s+/g, " ").trim().slice(0, 120);
}

// A picture from the phone, made small enough to send: at most 1600 px
// on its long side, JPEG, stepping the quality down until it is under
// ~550 KB (the server takes 600).
async function hellooCompressPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error("That file is not a picture.")); i.src = url; });
    let scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const w = Math.max(1, Math.round(img.naturalWidth * scale));
      const h = Math.max(1, Math.round(img.naturalHeight * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      for (const q of [0.82, 0.7, 0.58]) {
        const dataUrl = canvas.toDataURL("image/jpeg", q);
        const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);
        if (b64.length * 0.75 <= 550 * 1024) return { image: b64, mime: "image/jpeg", width: w, height: h, preview: dataUrl };
      }
      scale *= 0.75;
    }
    throw new Error("That picture is too big to send.");
  } finally {
    URL.revokeObjectURL(url);
  }
}

function hellooClientId() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// ── People ──────────────────────────────────────────────────────────────

function hellooCountry(iso) {
  const code = String(iso || "").toUpperCase();
  const c = typeof COUNTRY_BY_ISO === "object" && COUNTRY_BY_ISO ? COUNTRY_BY_ISO[code] : null;
  return { iso: code, name: (c && c.name) || code, flag: code.length === 2 ? isoToFlag(code) : "" };
}

// Every amount in Helloo reads the way GLOOBAL's receipt does: the number
// first, then the unit — "300.00 CEL | ₹", never "CEL | ₹ 300". A sign, when
// one is wanted, goes in front of the number ("+300.00 CEL | ₹").
function hellooMoneyText(amount, currency, sign) {
  const n = Math.abs(Number(amount) || 0);
  const num = typeof fmt === "function" ? fmt(n, currency) : n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const code = String(currency || "").toUpperCase();
  const coin = typeof COIN_CURRENCY === "string" && code === COIN_CURRENCY;
  const ticker = typeof COIN_TICKER !== "undefined" ? COIN_TICKER : "CEL";
  const symbol = (typeof CURRENCY_SYMBOL === "object" && CURRENCY_SYMBOL[code]) || code;
  const head = sign === "+" ? "+" : sign === "-" || sign === "−" ? "−" : (Number(amount) < 0 ? "−" : "");
  return coin || !symbol ? `${head}${num} ${ticker}` : `${head}${num} ${ticker} | ${symbol}`;
}

// What a paid message earned you, the way a chat says it: "+ 3 CEL". The
// amount in GLOOBAL's own unit (the number is the same one the app shows
// beside any currency's sign); whole amounts lose their ".00".
function hellooEarnedText(amount) {
  const n = Math.round((Number(amount) || 0) * 100) / 100;
  const text = n.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  return `+ ${text} ${typeof COIN_TICKER !== "undefined" ? COIN_TICKER : "CEL"}`;
}
// A business is a GLOOBAL shop: it comes under its own name, never one you
// gave it, and its paid messages may be shown on Home.
function hellooIsBusiness(person) {
  return Boolean(person && (person.handle || person.business));
}

function hellooShortDate(at) {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

// A contact card from the server → the person object the screens draw.
// How long a photo or clip stays, and what has happened to it.
function hellooSnapFields(m) {
  const view = m.view || {};
  const mode = view.mode || "keep";
  const gone = Boolean(m.takenBack) || (mode === "once" && Boolean(view.opened)) || (mode === "day" && view.expiresAt && new Date(view.expiresAt).getTime() < Date.now());
  return { forwarded: Boolean(m.forwarded), noForward: Boolean(m.noForward), viewMode: mode, opened: Boolean(view.opened), gone: Boolean(gone), takenBack: Boolean(m.takenBack), fx: m.fx || "", saved: Boolean(m.saved), canSave: mode === "keep" && view.save !== false && !(m.view && m.view.mode && view.save !== true), opens: Number(m.opens) || 0, lastOpenAt: m.lastOpenAt || null };
}
function hellooPersonFrom(card, photos) {
  if (!card) return null;
  const country = hellooCountry(card.countryIso);
  const paid = card.lastPaid;
  return {
    id: card.accountId,
    accountId: card.accountId,
    gloobalId: card.gloobalId,
    name: card.name || card.gloobalId || "",
    handle: card.handle || null,
    // (9 Dec) Which side of them this chat is with, as the server says
    // (GLOOBAL update 79): a payment here goes to that side. A server
    // that does not say yet means their personal side, as before.
    side: card.side === "shop" ? "shop" : "self",
    // Saved by you (on any of your sides), and your own name for them.
    saved: Boolean(card.saved),
    savedName: card.savedName || "",
    // The verified badge's colour: 1 Verified, 2 Rising, 3 Star, 4 Icon.
    badge: Number(card.badge) || 1,
    // A shop's calling hours ({ mode, from, to, open }); null for a person.
    calls: card.handle ? card.calls || null : null,
    iso: country.iso,
    flag: country.flag,
    country: country.name,
    hasPhoto: Boolean(card.hasPhoto),
    // A shop is pictured by its own logo (kept under "logo:<id>"); a
    // person by their photo, or by the emoji they chose to show instead.
    logo: Boolean(card.logo),
    emoji: card.emoji || null,
    photo: (photos && photos[(card.logo ? "logo:" : "") + card.accountId]) || null,
    lastPaid: paid
      ? `${paid.direction === "sent" ? "You paid" : "Paid you"} ${hellooMoneyText(paid.amount, paid.currency)} · ${hellooShortDate(paid.at)}`
      : card.chatted ? "Chatted on Helloo" : "",
    // The same, in parts, for rows that draw it rather than say it.
    lastPay: paid ? { out: paid.direction === "sent", amountText: hellooMoneyText(paid.amount, paid.currency), when: hellooShortDate(paid.at) } : null,
    // A group stands where a person would: its name, how many are in it.
    ...(card.group ? { group: true, groupKind: card.kind || "group", members: Number(card.members) || 0, flag: "", iso: "", country: hellooGroupLine(card.kind, card.members) } : {})
  };
}

// Under a group's name: "Group · 5 members", "Announcements · 120 members".
function hellooGroupLine(kind, members) {
  const n = Number(members) || 0;
  return `${kind === "announce" ? "Announcements" : "Group"} · ${n} ${n === 1 ? "member" : "members"}`;
}

// The signed-in account → the "me" object the screens draw.
function hellooMeFrom(user, photo) {
  if (!user) return null;
  const country = hellooCountry(user.countryIso);
  return {
    id: user.symbolId,
    gloobalId: user.symbolId,
    accountId: user.accountId || "",
    name: user.fullName || user.symbolId,
    about: "",
    iso: country.iso,
    flag: country.flag,
    country: country.name,
    city: "",
    currency: (typeof COUNTRY_CURRENCY === "object" && COUNTRY_CURRENCY[country.iso]) || "INR",
    photo: photo || null
  };
}

// ── Messages ────────────────────────────────────────────────────────────

function hellooDayLabel(d) {
  const now = new Date();
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((start(now) - start(d)) / 86400e3);
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
}

// A server message → a bubble. `theyReadAt` turns my ticks blue; a message
// still on its way (no server id yet) shows one grey tick.
function hellooBubbleFrom(m, meAccountId, theyReadAt, voiceState, names) {
  const mine = m.from === meAccountId || m.from === "me";
  const at = new Date(m.at || Date.now());
  // A group's own line ("Asha added Ravi"): quiet, in the middle.
  if (m.kind === "note") return { kind: "note", id: m.id, text: m.text || "", at, from: "them" };
  const base = {
    forwarded: Boolean(m.forwarded),
    id: m.id || m.clientId,
    clientId: m.clientId,
    from: mine ? "me" : "them",
    at,
    delivered: Boolean(m.id),
    read: Boolean(mine && m.id && theyReadAt && new Date(theyReadAt) >= at),
    seenAt: mine && m.id && theyReadAt && new Date(theyReadAt) >= at ? theyReadAt : null,
    pending: !m.id,
    // Written with no signal: waits on the phone and goes by itself.
    queued: Boolean(m.queued && !m.id)
  };
  // In a group, each message says who wrote it.
  const people = names && names.people;
  if (!mine && people && people[m.from]) { base.senderName = people[m.from]; base.senderId = m.from; }
  if (m.replyTo) {
    const quotedMine = m.replyTo.from === meAccountId;
    base.replyTo = { id: m.replyTo.id, who: quotedMine ? "You" : (people && people[m.replyTo.from]) || (names && names.them) || "Them", preview: m.replyTo.preview };
  }
  // Business chat: who wrote it for the shop — its assistant, or a person
  // on its team (set only by the server, so it can be trusted).
  if (m.by && m.by.kind) {
    const shopName = (names && (names.shop || names.them)) || "The shop";
    base.byKind = m.by.kind;
    base.byLabel = mine ? (m.by.kind === "system" ? "Your system" : m.by.name || "Your team") : m.by.kind === "system" ? `${shopName}'s assistant` : `${m.by.name || "Someone"} · ${shopName}`;
  }
  base.preview = hellooPreviewOf(m);
  base.source = m;
  if (m.paid && m.paid.amount) { base.paidText = hellooMoneyText(m.paid.amount, m.paid.currency); base.earnedText = hellooEarnedText(m.paid.amount, m.paid.currency); }
  if (m.kind === "deleted") return Object.assign(base, { kind: "deleted" });
  if (m.kind === "post") return Object.assign(base, { kind: "post", post: m.post || {} });
  // A game (server lib/hellooGames.js): the board or score as the server has
  // it, which mark is mine, and the card's actions (voiceState).
  if (m.kind === "game") {
    const g = m.game || {};
    const myMark = g.x && String(g.x) === String(meAccountId) ? "x" : g.o && String(g.o) === String(meAccountId) ? "o" : "";
    const mySeat = Array.isArray(g.seats) ? g.seats.findIndex((s) => String(s) === String(meAccountId)) : -1;
    const v = voiceState || {};
    return Object.assign(base, { kind: "game", game: g, myMark, mySeat, meId: String(meAccountId || ""), names: v.names || null, onPlay: v.onPlay, onAgain: v.onAgain, onAct: v.onAct, onOpenGame: v.onOpenGame, onCup: v.onCup });
  }
  if (m.kind === "sticker") return Object.assign(base, { kind: "sticker", stickerId: (m.sticker && m.sticker.id) || "", stickerMine: m.sticker && m.sticker.id === "mine" ? { mood: m.sticker.mood, cup: m.sticker.cup, prop: m.sticker.prop, words: m.sticker.words } : null });
  if (m.kind === "call") {
    const c = m.call || {};
    const v = voiceState || {};
    const missed = c.status === "missed" || (c.status === "cancelled" && !mine) || (c.status === "declined" && !mine);
    return Object.assign(base, { kind: "call", video: Boolean(c.video), seconds: c.seconds || 0, missed, statusText: c.status === "ended" ? "" : missed ? "" : c.status === "declined" ? "Declined" : c.status === "cancelled" ? "Cancelled" : "", onCallBack: v.onCallBack });
  }
  if (m.kind === "photo") {
    const v = voiceState || {};
    return Object.assign(base, hellooSnapFields(m), { kind: "photo", text: m.text || "", width: (m.photo && m.photo.width) || 0, height: (m.photo && m.photo.height) || 0, src: v.src || m.localSrc || null, onOpen: v.onOpen, busy: Boolean(v.busy), watchId: v.watchId || "" });
  }
  if (m.kind === "video") {
    const v = voiceState || {};
    return Object.assign(base, hellooSnapFields(m), { kind: "video", text: m.text || "", seconds: (m.video && m.video.seconds) || 0, onOpen: v.onOpen, busy: Boolean(v.busy) });
  }
  if (m.kind === "voice") {
    const v = voiceState || {};
    return Object.assign(base, { kind: "voice", forwarded: Boolean(m.forwarded), gone: Boolean(m.takenBack), takenBack: Boolean(m.takenBack), seconds: Math.round((m.voice && m.voice.seconds) || 0), playing: Boolean(v.playing), progress: v.progress, onPlay: v.onPlay });
  }
  if (m.kind === "payment" && m.payment && m.payment.purpose === "giveback") {
    const p = m.payment;
    return Object.assign(base, {
      kind: "refund",
      amountText: mine ? hellooMoneyText(p.amount, p.currency) : hellooMoneyText(p.destAmount || p.amount, p.destCurrency || p.currency),
      percent: p.percent || 0,
      ofText: "",
      what: "paid to reach",
      referenceId: p.referenceId
    });
  }
  if (m.kind === "order") {
    // An order from the shop's Bazaar price list, paid when it was placed.
    const o = m.order || {};
    const v = voiceState || {};
    return Object.assign(base, {
      kind: "order",
      items: (o.items || []).map((l) => ({ qty: l.qty, name: l.title, lineText: hellooMoneyText((Number(l.price) || 0) * (Number(l.qty) || 0), o.currency) })),
      totalText: hellooMoneyText(o.total, o.currency),
      total: o.total,
      currency: o.currency,
      note: o.note || "",
      paid: true,
      status: o.status || "placed",
      referenceId: m.payment && m.payment.referenceId,
      onOpenReceipt: v.onOpenReceipt,
      onStatus: v.onStatus,
      onRefund: v.onRefund,
      statusBusy: Boolean(v.statusBusy)
    });
  }
  if (m.kind === "payment") {
    const p = m.payment || {};
    return Object.assign(base, {
      kind: "receipt",
      amountText: mine ? hellooMoneyText(p.amount, p.currency, "-") : hellooMoneyText(p.destAmount || p.amount, p.destCurrency || p.currency, "+"),
      note: p.note || "",
      referenceId: p.referenceId,
      onOpenReceipt: voiceState && voiceState.onOpenReceipt
    });
  }
  // A shop asking to be paid (Business chat): GLOOBAL's own pay card.
  if (m.ask && m.ask.amount > 0) return Object.assign(base, { kind: "request", amountText: hellooMoneyText(m.ask.amount, m.ask.currency), note: m.ask.note || "", onPay: voiceState && voiceState.onPayAsk });
  return Object.assign(base, { kind: "text", text: m.text || "" });
}

function hellooThreadBubbles(messages, meAccountId, theyReadAt, voiceFor, names) {
  const out = [{ kind: "system", text: (names && names.intro) || "Private to you two · same GLOOBAL account" }];
  let lastDay = "";
  for (const m of messages) {
    const bubble = hellooBubbleFrom(m, meAccountId, theyReadAt, voiceFor ? voiceFor(m) : null, names);
    const day = hellooDayLabel(bubble.at);
    if (day !== lastDay) {
      out.push({ kind: "day", text: day });
      lastDay = day;
    }
    out.push(bubble);
  }
  return out;
}

// A chat-list row from the server → the chat object HellooChatRow reads
// (it draws the last element of `messages`).
function hellooChatRowFrom(chat, photos) {
  const person = hellooPersonFrom(chat.person, photos);
  const isGroup = Boolean(chat.group);
  const last = chat.last
    ? {
        kind: "text",
        // A group: "Asha: see you at 7" (its own lines as they are).
        text: isGroup && chat.last.kind !== "note" && chat.last.fromName && chat.last.fromName !== "You" ? `${chat.last.fromName}: ${chat.last.preview}` : chat.last.preview,
        from: isGroup ? (chat.last.fromName === "You" && chat.last.kind !== "note" ? "me" : "them") : chat.last.from === chat.person.accountId ? "them" : "me",
        at: new Date(chat.lastAt),
        read: Boolean(!isGroup && chat.theyReadAt && new Date(chat.theyReadAt) >= new Date(chat.lastAt)),
        // Their last message paid to reach you: the row says so.
        paidText: chat.last.paid && chat.last.paid.amount ? hellooMoneyText(chat.last.paid.amount, chat.last.paid.currency) : ""
      }
    : null;
  if (person) person.online = Boolean(chat.online);
  // The name on a chat is the one YOU saved it under, when you saved one:
  // "Papa", "()+". Their own account name is kept beside it for the places
  // that must say who they really are (a payment, their profile).
  const savedName = typeof chat.savedName === "string" ? chat.savedName : "";
  if (person && savedName) { person.accountName = person.name; person.name = savedName; }
  return { id: chat.id, group: chat.group || null, person, unread: chat.unread || 0, muted: Boolean(chat.muted), pinned: Boolean(chat.pinned), savedName, private: Boolean(chat.private), offHome: Boolean(chat.offHome), theme: typeof chat.theme === "string" ? chat.theme : "", released: chat.released || null, releaseState: chat.releaseState || null, messages: last ? [last] : [], lastAt: chat.lastAt, theyReadAt: chat.theyReadAt };
}

// ── FINDING A CHAT ──────────────────────────────────────────────────────
//
// Home shows no chats. A chat list is a history anyone can read at a
// glance — who you talk to, and how lately — so Helloo keeps it off the
// screen and a chat is CALLED UP by typing its name:
//
//   * an ordinary chat appears as soon as the first letters of its name
//     are typed (the start of any word in it), or four or more symbols of
//     its GLOOBAL ID;
//   * a PRIVATE chat appears only when its whole saved name is typed,
//     exactly. "()" does not find "()+", and a private chat is never found
//     by the person's own name or ID. A near miss looks the same as a name
//     that does not exist: an empty screen.
//
// `privateLocked` is the pause after too many wrong tries (HellooApp):
// while it holds, private chats do not answer at all.
var HELLOO_PRIVATE_NAME_MIN = 3;
function hellooNameKey(value) {
  return String(value == null ? "" : value).replace(/\s+/g, " ").trim().toLowerCase();
}
function hellooChatsFor(rows, query, privateLocked) {
  const q = hellooNameKey(query);
  if (!q) return [];
  const raw = String(query || "").trim();
  return (rows || []).filter((c) => {
    if (c.private) return !privateLocked && hellooNameKey(c.savedName) === q;
    const name = hellooNameKey(c.person && c.person.name);
    if (name.indexOf(q) === 0 || name.split(" ").some((word) => word.indexOf(q) === 0)) return true;
    return raw.length >= 4 && String((c.person && c.person.gloobalId) || "").indexOf(raw) >= 0;
  });
}
// ── WHAT HOME MAY SHOW ──────────────────────────────────────────────────
//
// One kind of message is not personal: a BUSINESS that paid to reach you.
// Those are shown on Home as cards — who, and what they said — because
// being seen is what the business paid for, and nothing about you is in
// them. The amount is not on the card: what you earn appears inside the
// chat, once you open it.
//
// A chat is a card only while it is all of: from a business, its latest
// message paid and still unread, not private, and not one you chose to
// keep off Home. Everything else stays a number.
function hellooHomeCards(rows) {
  return (rows || []).filter((c) => {
    const last = c.messages && c.messages[c.messages.length - 1];
    return hellooIsBusiness(c.person) && !c.private && !c.offHome && c.unread > 0 && last && last.from === "them" && Boolean(last.paidText);
  });
}
// Whether typed text is exactly some private chat's saved name.
function hellooIsPrivateName(rows, query) {
  const q = hellooNameKey(query);
  return Boolean(q) && (rows || []).some((c) => c.private && hellooNameKey(c.savedName) === q);
}

// ── Live socket ─────────────────────────────────────────────────────────
//
// One socket while signed in. It authenticates with the first frame, comes
// back by itself (1 s, 2 s, 4 s … 30 s) after a drop or a Render cold
// start, and reconnects at once when the app returns to the foreground.
function hellooLiveUrl() {
  return `${GLOOBAL_API_BASE.replace(/^http/i, "ws")}/api/helloo/live`;
}

function useHellooLive(enabled, onEvent, sendRef) {
  const [status, setStatus] = useStateH11("offline");
  const handler = useRefH11(onEvent);
  handler.current = onEvent;
  useEffectH11(() => {
    if (!enabled || typeof WebSocket === "undefined") return undefined;
    let ws = null;
    let stopped = false;
    let retry = 0;
    let timer = null;
    const connect = () => {
      if (stopped) return;
      const token = gloobalAuthToken();
      if (!token) { setStatus("offline"); return; }
      setStatus("connecting");
      try { ws = new WebSocket(hellooLiveUrl()); } catch (e) { schedule(); return; }
      ws.onopen = () => ws.send(JSON.stringify({ type: "auth", token }));
      if (sendRef) {
        const mine = ws;
        sendRef.current = (frame) => { try { if (mine.readyState === 1) mine.send(JSON.stringify(frame)); } catch (err) { /* closing */ } };
      }
      ws.onmessage = (e) => {
        let frame;
        try { frame = JSON.parse(e.data); } catch (err) { return; }
        if (frame.type === "ready") {
          retry = 0;
          setStatus("live");
          tellSeen();
          if (handler.current) handler.current({ type: "ready" });
          return;
        }
        if (handler.current) handler.current(frame);
      };
      ws.onclose = (e) => {
        ws = null;
        if (stopped) return;
        setStatus("offline");
        // Token refused. Nothing used to follow: the person stayed on screen,
        // signed in to nothing, until their next tap (audit). One ordinary
        // request now runs the app's own session-expired path if the token
        // really is dead, and costs nothing if it is not.
        if (e && e.code === 4401) { hellooApi.faces().catch(() => {}); return; }
        schedule();
      };
      ws.onerror = () => {};
    };
    const schedule = () => {
      if (stopped) return;
      clearTimeout(timer);
      const wait = Math.min(30000, 1000 * Math.pow(2, retry));
      retry += 1;
      timer = setTimeout(connect, wait);
    };
    // (23 Dec 2026, the founder: "I have not seen any kind of Helloo
    // notification".) The server sent a notification only when this account
    // had no socket open — but a phone keeps the socket for minutes after
    // Helloo goes to the background or the screen locks, so it never sent
    // one. The socket now says whether Helloo is on screen; the server
    // notifies whenever nobody is looking, socket or not.
    const tellSeen = () => {
      try { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ type: document.visibilityState === "visible" ? "here" : "away" })); } catch (e) { /* closing */ }
    };
    const wake = () => {
      tellSeen();
      if (document.visibilityState === "visible" && !ws) { retry = 0; clearTimeout(timer); connect(); }
    };
    window.addEventListener("pagehide", tellSeen);
    connect();
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
      window.removeEventListener("pagehide", tellSeen);
      if (ws) try { ws.close(); } catch (e) { /* closing */ }
    };
  }, [enabled]);
  return status;
}

// ── Voice notes ─────────────────────────────────────────────────────────

var HELLOO_VOICE_MAX_SECONDS = 120;

function hellooVoiceMime() {
  if (typeof MediaRecorder === "undefined") return null;
  const options = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus", "audio/aac"];
  for (const o of options) {
    try { if (MediaRecorder.isTypeSupported(o)) return o; } catch (e) { /* older browser */ }
  }
  return "";
}

// start() asks for the microphone and records; stop() resolves with
// { audio (base64), mime, seconds }; cancel() throws it away. Stops by
// itself at two minutes.
function hellooVoiceRecorder(onTick, onAutoStop) {
  let recorder = null;
  let stream = null;
  let chunks = [];
  let startedAt = 0;
  let tick = null;
  let cancelled = false;
  let resolveStop = null;
  const cleanup = () => {
    clearInterval(tick);
    if (stream) stream.getTracks().forEach((t) => t.stop());
    stream = null;
  };
  return {
    async start() {
      const mime = hellooVoiceMime();
      if (mime === null) throw new Error("This browser cannot record audio.");
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recorder = mime ? new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 24000 }) : new MediaRecorder(stream);
      chunks = [];
      recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      recorder.onstop = async () => {
        const seconds = (Date.now() - startedAt) / 1000;
        cleanup();
        if (cancelled || !resolveStop) { if (resolveStop) resolveStop(null); return; }
        const type = (recorder.mimeType || mime || "audio/webm").split(";")[0];
        const blob = new Blob(chunks, { type });
        const buf = new Uint8Array(await blob.arrayBuffer());
        let bin = "";
        for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
        resolveStop({ audio: btoa(bin), mime: type, seconds: Math.max(1, Math.min(HELLOO_VOICE_MAX_SECONDS, seconds)) });
      };
      startedAt = Date.now();
      recorder.start(250);
      tick = setInterval(() => {
        const s = (Date.now() - startedAt) / 1000;
        if (onTick) onTick(s);
        if (s >= HELLOO_VOICE_MAX_SECONDS && onAutoStop) onAutoStop();
      }, 250);
    },
    stop() {
      return new Promise((resolve) => {
        resolveStop = resolve;
        if (recorder && recorder.state !== "inactive") recorder.stop();
        else resolve(null);
      });
    },
    cancel() {
      cancelled = true;
      if (recorder && recorder.state !== "inactive") recorder.stop();
      cleanup();
    }
  };
}

// ── Push ────────────────────────────────────────────────────────────────

function hellooB64ToBytes(b64) {
  const padded = (b64 + "===".slice((b64.length + 3) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function hellooPushSupported() {
  return typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";
}

// Subscribes this device for Helloo message notifications (app: "helloo",
// so Gloobal's payment pushes are never sent here). `ask` = false only
// re-syncs a permission already given; it never prompts.
async function hellooPushSync(ask) {
  if (!hellooPushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "blocked";
  if (Notification.permission !== "granted") {
    if (!ask) return "off";
    const answer = await Notification.requestPermission();
    if (answer !== "granted") return answer === "denied" ? "blocked" : "off";
  }
  const key = await GloobalApi.getPushPublicKey();
  if (!key.enabled || !key.publicKey) return "unavailable";
  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: hellooB64ToBytes(key.publicKey) });
  const json = sub.toJSON();
  await gloobalApiClient.post("/api/push/subscribe", {
    endpoint: json.endpoint,
    keys: json.keys || {},
    userAgent: navigator.userAgent,
    app: "helloo"
  });
  return "on";
}

// A call from the server → the row the Calls side draws.
function hellooCallFrom(c, photos) {
  const person = hellooPersonFrom(c.person, photos);
  const missed = c.status === "missed" || (c.direction === "in" && (c.status === "cancelled" || c.status === "declined"));
  return { id: c.id, chatId: c.chatId, person, direction: c.direction, video: Boolean(c.video), status: c.status, seconds: c.seconds || 0, at: new Date(c.at), missed };
}

// Which side to open on: whatever happened last. A message (sent or
// received) → Messages; a call (made, received or missed) → Calls.
function hellooLatestSide(chats, calls) {
  // A chat whose newest item is a call counts for the Calls side.
  const lastChat = (chats || []).filter((c) => !(c.last && c.last.kind === "call")).reduce((t, c) => Math.max(t, new Date(c.lastAt || 0).getTime()), 0);
  const lastCall = Math.max(
    (calls || []).reduce((t, c) => Math.max(t, new Date(c.at || 0).getTime()), 0),
    (chats || []).filter((c) => c.last && c.last.kind === "call").reduce((t, c) => Math.max(t, new Date(c.lastAt || 0).getTime()), 0)
  );
  if (!lastChat && !lastCall) return "chats";
  return lastCall > lastChat ? "calls" : "chats";
}

// ── A call between two phones (WebRTC) ──────────────────────────────────
//
// The server only passes the handshake along; the sound and picture go
// phone to phone. The caller makes the offer once the other side answers;
// the callee answers it. Network candidates are exchanged as they come.
function hellooPeer(iceServers, sendSignal, onRemoteStream, onState) {
  const pc = new RTCPeerConnection({ iceServers: iceServers && iceServers.length ? iceServers : [{ urls: "stun:stun.l.google.com:19302" }] });
  const remote = new MediaStream();
  const pending = [];
  let remoteSet = false;
  pc.onicecandidate = (e) => { if (e.candidate) sendSignal({ candidate: e.candidate.toJSON() }); };
  pc.ontrack = (e) => { e.streams[0] ? e.streams[0].getTracks().forEach((t) => remote.addTrack(t)) : remote.addTrack(e.track); onRemoteStream(remote); };
  pc.onconnectionstatechange = () => onState && onState(pc.connectionState);
  return {
    pc,
    addLocal(stream) { stream.getTracks().forEach((t) => pc.addTrack(t, stream)); },
    // `again`: the other side missed the first one — fresh paths too.
    async offer(again) { const d = await pc.createOffer(again ? { iceRestart: true } : undefined); await pc.setLocalDescription(d); sendSignal({ sdp: pc.localDescription.toJSON() }); },
    async handle(data) {
      if (data.sdp) {
        await pc.setRemoteDescription(new RTCSessionDescription(data.sdp));
        remoteSet = true;
        while (pending.length) { try { await pc.addIceCandidate(pending.shift()); } catch (e) { /* stale */ } }
        if (data.sdp.type === "offer") { const d = await pc.createAnswer(); await pc.setLocalDescription(d); sendSignal({ sdp: pc.localDescription.toJSON() }); }
      } else if (data.candidate) {
        const c = new RTCIceCandidate(data.candidate);
        if (remoteSet) { try { await pc.addIceCandidate(c); } catch (e) { /* stale */ } } else pending.push(c);
      }
    },
    close() { try { pc.getSenders().forEach((s) => s.track && s.track.stop()); } catch (e) { /* closed */ } try { pc.close(); } catch (e) { /* closed */ } }
  };
}

// ── The other camera ──────────────────────────────────────────────────
// Front ⇄ back, the same way on every phone (26 Nov). Flip used to ask for
// the second camera while the first was still on; many Android phones
// cannot run two cameras at once, so it failed and nothing changed. Now:
//   * the caller lets the camera in use go FIRST;
//   * the other side is asked for exactly; a phone that does not say which
//     way its cameras face gets the camera named for that side, else its
//     next camera ("avoid": the one we had);
//   * a camera still closing is given a moment and asked again.
// If nothing opens it throws, and the caller opens the one it had again.
var hellooCamWait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function hellooOpenCamera(facing, size, avoidId) {
  const md = navigator.mediaDevices;
  const ask = async (video) => {
    try { return await md.getUserMedia({ video, audio: false }); } catch (e) {
      if (e && (e.name === "NotReadableError" || e.name === "AbortError" || e.name === "TrackStartError")) { await hellooCamWait(450); return md.getUserMedia({ video, audio: false }); }
      throw e;
    }
  };
  const idOf = (s) => { const t = s && s.getVideoTracks()[0]; return (t && t.getSettings && t.getSettings().deviceId) || ""; };
  const base = Object.assign({}, size || {});
  try {
    const s = await ask(Object.assign({ facingMode: { exact: facing } }, base));
    if (!avoidId || idOf(s) !== avoidId) return s;
    s.getTracks().forEach((t) => t.stop());
  } catch (e) { /* this phone does not say which way, or has no such camera */ }
  let cams = [];
  try { cams = (await md.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId); } catch (e) { cams = []; }
  const side = facing === "environment" ? /back|rear|environment|world/i : /front|user|face|selfie/i;
  const others = cams.filter((d) => d.deviceId !== avoidId);
  const at = cams.findIndex((d) => d.deviceId === avoidId);
  const pick = others.find((d) => side.test(d.label || "")) || (at >= 0 && cams.length > 1 ? cams[(at + 1) % cams.length] : others[0]);
  if (pick) { try { return await ask(Object.assign({ deviceId: { exact: pick.deviceId } }, base)); } catch (e) { /* last try below */ } }
  return ask(Object.assign({ facingMode: facing }, base));
}
// Which way a camera track faces, when the phone says; else what we asked.
function hellooFacingOf(track, asked) {
  const f = track && track.getSettings ? track.getSettings().facingMode : "";
  return f === "environment" || f === "user" ? f : asked;
}

async function hellooLocalMedia(video, facing) {
  const constraints = { audio: { echoCancellation: true, noiseSuppression: true }, video: video ? { facingMode: facing || "user", width: { ideal: 640 }, height: { ideal: 480 } } : false };
  return navigator.mediaDevices.getUserMedia(constraints);
}

// A ringtone and a ringback made on the phone, so an incoming call is
// heard without any audio file. One sound engine for the whole app, woken by
// the first tap: a phone keeps sound off until the person has touched the
// page, so a call that comes in later still rings out loud.
var hellooAudio = { ctx: null };
function hellooAudioCtx() {
  try {
    if (!hellooAudio.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null; hellooAudio.ctx = new AC(); }
    if (hellooAudio.ctx.state === "suspended") hellooAudio.ctx.resume().catch(() => {});
    return hellooAudio.ctx;
  } catch (e) { return null; }
}
try {
  if (typeof window !== "undefined") {
    const wake = () => { hellooAudioCtx(); };
    ["pointerdown", "touchstart", "keydown"].forEach((ev) => window.addEventListener(ev, wake, { capture: true, passive: true }));
  }
} catch (e) { /* no window (tests) */ }
function hellooTone(kind) {
  let timer = null, out = null;
  const beep = (ctx, f, when, len, vol) => {
    const o = ctx.createOscillator(); const g = ctx.createGain();
    o.type = "sine"; o.frequency.value = f; o.connect(g); g.connect(out);
    g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(vol, when + 0.02); g.gain.setValueAtTime(vol, when + len - 0.05); g.gain.exponentialRampToValueAtTime(0.0001, when + len);
    o.start(when); o.stop(when + len + 0.02);
  };
  // Ring: a bright two-note phrase, twice, every 2.2 s (loud, with a buzz).
  // Ringback: the steady "tring… tring…" a caller hears, 425 Hz, the Indian
  // network's own tone: 0.4 on, 0.2 off, 0.4 on, then quiet.
  const cycle = () => {
    const ctx = hellooAudio.ctx; if (!ctx || !out) return;
    const t = ctx.currentTime + 0.02;
    if (kind === "ring") { [0, 0.3, 0.75, 1.05].forEach((d, i) => beep(ctx, i % 2 ? 1175 : 880, t + d, 0.26, 0.5)); }
    else { beep(ctx, 425, t, 0.4, 0.22); beep(ctx, 425, t + 0.6, 0.4, 0.22); }
  };
  return {
    start() {
      try {
        const ctx = hellooAudioCtx();
        try { window.__hellooTone = { kind, playing: () => this.playing() }; } catch (e) { /* ignore */ }
        if (ctx) { out = ctx.createGain(); out.gain.value = 1; out.connect(ctx.destination); cycle(); timer = setInterval(cycle, kind === "ring" ? 2200 : 3000); }
        if (navigator.vibrate && kind === "ring") { navigator.vibrate([500, 300, 500]); const v = setInterval(() => { try { navigator.vibrate([500, 300, 500]); } catch (e) { /* ignore */ } }, 2200); const t0 = timer; timer = { a: t0, v }; }
      } catch (e) { /* no audio */ }
    },
    stop() {
      if (timer && typeof timer === "object" && "v" in timer) { clearInterval(timer.a); clearInterval(timer.v); } else clearInterval(timer);
      timer = null;
      if (out) { try { out.disconnect(); } catch (e) { /* gone */ } out = null; }
      if (navigator.vibrate) try { navigator.vibrate(0); } catch (e) { /* ignore */ }
    },
    // For a check: is the sound engine actually playing?
    playing() { return Boolean(out && hellooAudio.ctx && hellooAudio.ctx.state === "running"); }
  };
}

// THE NUMBER ON HELLOO'S ICON (30 Nov): unread messages plus missed calls
// not looked at yet, on the home-screen icon of the installed app. Set by
// the app while it is open and by the service worker when a push arrives.
// A phone that does not let an app set it (Android counts the waiting
// notifications itself) ignores this, which is the correct amount.
function hellooSetAppBadge(count) {
  try {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (typeof navigator === "undefined") return;
    if (n > 0) navigator.setAppBadge?.(n);
    else navigator.clearAppBadge?.();
  } catch (e) { /* never worth a crash */ }
}
// ── An order paid for but not yet placed (audit C7, 3 Dec 2026) ─────────
// Helloo pays first and then places the order. If the app closed or the
// network dropped in between, the paid reference lived only in memory, so
// the shop had the money and no order. It is now kept on the phone until
// the order is placed, and placed again the next time Helloo opens — within
// the hour the server accepts a payment for an order.
var HELLOO_PENDING_ORDERS_KEY = "helloo.pendingOrders.v1";
var HELLOO_PENDING_ORDER_MS = 60 * 60 * 1000;
function hellooPendingOrdersLoad() {
  try { const v = JSON.parse(localStorage.getItem(HELLOO_PENDING_ORDERS_KEY) || "[]"); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
function hellooPendingOrdersSave(list) {
  try { localStorage.setItem(HELLOO_PENDING_ORDERS_KEY, JSON.stringify(list.slice(-20))); } catch (e) { /* this session only */ }
}
function hellooPendingOrderAdd(entry) {
  hellooPendingOrdersSave(hellooPendingOrdersLoad().filter((p) => p.clientId !== entry.clientId).concat([entry]));
}
function hellooPendingOrderDrop(clientId) {
  hellooPendingOrdersSave(hellooPendingOrdersLoad().filter((p) => p.clientId !== clientId));
}
// Placed on the side it was paid from, whatever side is open now.
function hellooPendingOrderSend(p) {
  const path = `/api/helloo/chats/${encodeURIComponent(p.chatId)}/messages${p.as ? `?as=${encodeURIComponent(p.as)}` : ""}`;
  return gloobalApiClient.post(path, { kind: "order", clientId: p.clientId, referenceId: p.referenceId, order: { items: p.items, note: p.note || "" } });
}

var HELLOO_CALLS_SEEN_KEY = "helloo.callsSeenAt.v1";
function hellooCallsSeenLoad() { try { return Number(localStorage.getItem(HELLOO_CALLS_SEEN_KEY)) || 0; } catch (e) { return 0; } }
function hellooCallsSeenSave(at) { try { localStorage.setItem(HELLOO_CALLS_SEEN_KEY, String(at)); } catch (e) { /* this tab only */ } }
// Missed calls somebody has not looked at: after they last opened Calls,
// and a week back at most — the same rule the server counts by.
function hellooMissedUnseen(calls, seenAt, now = Date.now()) {
  const since = Math.max(Number(seenAt) || 0, now - 7 * 864e5);
  // A call they declined themselves is one they saw.
  return (calls || []).filter((c) => c && c.missed && c.direction === "in" && c.status !== "declined" && new Date(c.at).getTime() > since).length;
}

// ── Kept on this phone for no-signal moments (30 Dec 2026) ───────────────
//
// Founder: Helloo should open with its chats even with no internet, and send
// what was typed once signal is back.
//   - The chat list and the latest 40 messages of each chat are kept on this
//     phone (IndexedDB), per account and side. Private chats and see-once
//     photos and clips never are; pictures themselves are not kept.
//   - Signing out empties it.
//   - Words and stickers written with no signal wait in an OUTBOX and go by
//     themselves, in order, when the connection is back. The server keeps
//     one copy per clientId, so a resend never doubles a message.
var HELLOO_KEEP_MSGS = 40;
var HELLOO_KEEP_CHATS = 60;
var HELLOO_OUTBOX_KINDS = { text: true, sticker: true };
var hellooKeepDb = null;
function hellooKeepStore() {
  if (hellooKeepDb) return hellooKeepDb;
  hellooKeepDb = new Promise((resolve, reject) => {
    try {
      const req = indexedDB.open("helloo-kept", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("kv");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (e) { reject(e); }
  });
  hellooKeepDb.catch(() => { hellooKeepDb = null; });
  return hellooKeepDb;
}
async function hellooKeepGet(k) {
  try {
    const db = await hellooKeepStore();
    return await new Promise((resolve) => { const r = db.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => resolve(r.result || null); r.onerror = () => resolve(null); });
  } catch (e) { return null; }
}
async function hellooKeepSet(k, v) {
  try {
    const db = await hellooKeepStore();
    await new Promise((resolve) => { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").put(v, k); tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); tx.onabort = () => resolve(); });
  } catch (e) { /* a private window keeps nothing */ }
}
async function hellooKeepDrop(k) {
  try {
    const db = await hellooKeepStore();
    await new Promise((resolve) => { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").delete(k); tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); });
  } catch (e) { /* nothing kept */ }
}
// Signing out: nothing of this account stays on the phone.
async function hellooKeepClear() {
  try {
    const db = await hellooKeepStore();
    await new Promise((resolve) => { const tx = db.transaction("kv", "readwrite"); tx.objectStore("kv").clear(); tx.oncomplete = () => resolve(); tx.onerror = () => resolve(); });
  } catch (e) { /* nothing kept */ }
}
function hellooKeepKey(kind, chatId) {
  return `${kind}:${hellooFaceNow.account || "-"}:${hellooFaceNow.as || "self"}${chatId ? `:${chatId}` : ""}`;
}
function hellooKeepRows(rows) {
  return (rows || []).filter((c) => c && c.id && !c.private).slice(0, HELLOO_KEEP_CHATS);
}
function hellooKeepOnce(m) {
  return (m.kind === "photo" || m.kind === "video") && ((m.view && m.view.mode === "once") || m.viewMode === "once");
}
function hellooKeepMessages(list) {
  return (list || []).filter((m) => m && m.id && !hellooKeepOnce(m)).slice(-HELLOO_KEEP_MSGS).map((m) => {
    const c = Object.assign({}, m);
    delete c.localSrc; delete c.retryBody; delete c.failed; delete c.queued;
    return c;
  });
}
function hellooOnline() {
  return typeof navigator === "undefined" || navigator.onLine !== false;
}
