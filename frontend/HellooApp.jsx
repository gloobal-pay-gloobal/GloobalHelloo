// frontend/HellooApp.jsx
//
// The app. Sign in with a GLOOBAL ID and PIN, then Chats · Calls · Dial · Me
// on real data: contacts are the people you have paid or been paid by on
// GLOOBAL, chats live on the GLOOBAL server and arrive over a live socket,
// voice notes are recorded on the phone, and Pay in a chat is a real GLOOBAL
// transfer confirmed with your PIN.
//
// Calls, prices for strangers, Share nearby, letters and Activity are the
// later Release 1 steps (docs/SPEC-v1.md); their screens stay in the bundle
// but nothing here pretends they work.
import { useState as useStateH9, useEffect as useEffectH9, useMemo as useMemoH9, useRef as useRefH9, useCallback as useCallbackH9 } from "react";

var HELLOO_PIN_LENGTH = 6;
// A sign-in made here is Helloo's: 90 days unused, not GLOOBAL's seven
// (gloobalApi.js login, server issueAuthToken).
if (typeof gloobalSetClientApp === "function") gloobalSetClientApp("helloo");

function hellooSignedInUser() {
  const session = typeof gloobalSessionLoad === "function" ? gloobalSessionLoad() : null;
  return session && session.user && session.token && gloobalAuthTokenLooksLive(session.token) ? session.user : null;
}

// Path or query that should open a chat once signed in:
//   ?chat=<chatId>                       a Helloo notification
//     &game=<messageId>                  …opening that game ("Play")
//   ?callback=<chatId>[&video=1]         "Call back" on a missed call
//   ?post=<postId>                       a Social notification ("See post")
//   ?social=activity                     a new follower
//   ?collection=<id>                     a saved collection somebody shared
//   /p/<digits>, /u/<digits>, /s/<digits> a GLOOBAL QR or pay link
function hellooDeepLink() {
  try {
    const url = new URL(window.location.href);
    const chat = url.searchParams.get("chat");
    const game = url.searchParams.get("game");
    if (chat) return { chatId: chat, reply: url.searchParams.get("reply") === "1", game: game && /^[A-Za-z0-9_-]{1,40}$/.test(game) ? game : "" };
    const back = url.searchParams.get("callback");
    if (back) return { callback: back, video: url.searchParams.get("video") === "1" };
    const post = url.searchParams.get("post");
    if (post && /^[a-f0-9]{24}$/i.test(post)) return { post, boost: url.searchParams.get("social") === "boost" };
    if (url.searchParams.get("social")) return { social: true };
    const shelf = url.searchParams.get("collection");
    if (shelf && /^[a-f0-9]{24}$/i.test(shelf)) return { collection: shelf };
    if (url.searchParams.get("requests")) return { requests: true };
    // An app's message (?apps=<its client ID>), or the Apps list (?apps=1).
    const apps = url.searchParams.get("apps");
    if (apps) return { apps: /^gt_[0-9a-f]{20}$/.test(apps) ? apps : "1" };
    // GLOOBAL School's Question Centre (?school=1), or a friend's challenge (?school=<code>).
    const school = url.searchParams.get("school");
    if (school) return { school: /^[A-Za-z0-9]{6}$/.test(school) ? school.toUpperCase() : "1" };
    if (url.searchParams.get("calls") || url.searchParams.get("call")) return { calls: true };
    const parsed = typeof parseGloobalPayPayload === "function" ? parseGloobalPayPayload(`${HELLOO_GLOOBAL_SITE}${url.pathname}`) : null;
    if (parsed && parsed.gloobalId) return { gloobalId: parsed.gloobalId };
  } catch (e) { /* no URL API */ }
  return null;
}

// The side this phone last used for the account, before the first request
// goes out. A notification's link names the side it is for (?as=).
function hellooBootFace(user) {
  hellooFaceLoad(user ? user.accountId : "");
  if (!user) return;
  try {
    const as = new URL(window.location.href).searchParams.get("as");
    if (as && as !== hellooFaceNow.as) hellooFaceSave(user.accountId, as);
  } catch (e) { /* no URL API */ }
}

function hellooClearDeepLink() {
  try { window.history.replaceState(null, "", "/"); } catch (e) { /* ignore */ }
}

// ── LOCKED ───────────────────────────────────────────────────────────────
//
// What shows after five minutes away. Chosen 14 Dec 2026 by the founder
// from a run of versions ("B2", with Helloo's name where "Touch to open"
// was): whose Helloo this is, one big fingerprint circle, the name, and two
// small links at the foot. Nothing else.
//
// Nobody has to tap. The check starts by itself when the lock shows and
// again whenever Helloo comes back to the front; if the fingerprint or face
// does not match, the PIN pad opens by itself. The circle is still a button
// (to try again), and "Use PIN" works at any moment — even while the phone
// is still checking, so a check that never answers cannot trap anybody.
//
// The icon says what the phone will check (founder, 14 Dec: "for face lock
// we need a face icon"). A website is never told which sensor the phone
// uses, so this is read from the phone itself:
//   - an iPhone with Face ID (every iPhone with a screen 812 points or
//     taller — the iPhone X and everything since; the SE and 8 have Touch
//     ID) → a face;
//   - no fingerprint or face here, or fingerprint switched off for this
//     account → a lock, because the PIN is what opens Helloo;
//   - anything else → the fingerprint. Android phones do not say whether a
//     face or a finger stands behind the check, and most use a finger.
// Wherever there is a face or a finger, the screen shows both: the
// fingerprint circle inside Face ID's four corners. The guess only chooses
// the words under it while it checks.
function hellooUnlockKindGuess(nav, scr) {
  const ua = String((nav && nav.userAgent) || "");
  if (/iPhone/.test(ua)) {
    const tall = Math.max(Number(scr && scr.width) || 0, Number(scr && scr.height) || 0);
    return tall >= 812 ? "face" : "finger";
  }
  return "finger";
}
function useHellooUnlockKind() {
  const [kind, setKind] = useStateH9(() => (typeof navigator === "undefined" ? "finger" : hellooUnlockKindGuess(navigator, typeof screen === "undefined" ? null : screen)));
  useEffectH9(() => {
    let live = true;
    (async () => {
      const off = typeof gloobalBiometricLoginEnabled !== "undefined" && gloobalBiometricLoginEnabled === false;
      const can = typeof gloobalPlatformAuthenticatorAvailable === "function" ? await gloobalPlatformAuthenticatorAvailable() : false;
      if (live && (off || !can)) setKind("pin");
    })();
    return () => { live = false; };
  }, []);
  return kind;
}
// Chosen 14 Dec (founder: "4 is better", "Hi Sanjeev as Helloo Sanjeev,
// top header"): Helloo's name and yours across the top, read as one
// greeting; the fingerprint circle inside Face ID's four corners, so face
// and fingerprint are both on the screen at once. The mark itself is
// GLOOBAL's (components/common/unlockMark.jsx), shared so both apps show the
// same thing when they ask for a face or a finger; here in Helloo's colours.
function HellooLockScreen({ me, note, checking, onUnlock, onUsePin, onSignOut }) {
  const kind = useHellooUnlockKind();
  const first = String((me && (me.handle || me.name)) || "").split(" ")[0];
  const failed = Boolean(note) && !checking;
  const words = checking ? (kind === "face" ? "Look at your phone…" : kind === "pin" ? "Enter your PIN…" : "Checking it's you…") : failed ? note : kind === "pin" ? "Your PIN opens Helloo" : "Face or fingerprint";
  return <HellooScreen><div data-testid="helloo-locked" data-state={checking ? "checking" : failed ? "failed" : "ready"} data-kind={kind} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", padding: "calc(34px + env(safe-area-inset-top, 0px)) 24px calc(20px + env(safe-area-inset-bottom, 0px))", textAlign: "center", background: T.bg }}>
    <h1 data-testid="helloo-lock-header" style={{ margin: 0, display: "flex", alignItems: "baseline", justifyContent: "center", flexWrap: "wrap", columnGap: 10, fontSize: 28, lineHeight: 1.2 }}>
      <span data-testid="helloo-lock-wordmark"><HellooWordmark /></span>
      {first ? <span data-testid="helloo-lock-name" style={{ fontWeight: 900, fontFamily: T.fontDisplay, letterSpacing: -0.5, background: "linear-gradient(90deg, #7C3AED, #DB2777)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{first}</span> : null}
    </h1>
    <div style={{ flex: 1 }} />
    <GloobalUnlockMark testid="helloo-lock-mark" state={checking ? "checking" : failed ? "failed" : "ready"} pin={kind === "pin"} fill="linear-gradient(145deg, #7C3AED 0%, #A21CAF 55%, #DB2777 100%)" edge="#A21CAF" glow="#7C3AED" onClick={onUnlock} label="Open Helloo" />
    <div role={failed ? "alert" : "status"} data-testid="helloo-lock-note" style={{ fontSize: 13.5, fontWeight: 600, lineHeight: 1.45, marginTop: 14, maxWidth: 290, minHeight: 20, color: failed ? T.negative : T.inkSoft }}>{words}</div>
    <div style={{ flex: 1.3 }} />
    <div style={{ display: "flex", gap: 30 }}>
      <button type="button" data-testid="helloo-use-pin" onClick={onUsePin || onUnlock} className="v2-tap" style={{ border: "none", background: "none", padding: "8px 4px", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 800, color: T.accent, whiteSpace: "nowrap" }}>Use PIN</button>
      <button type="button" data-testid="helloo-lock-signout" onClick={onSignOut} className="v2-tap" style={{ border: "none", background: "none", padding: "8px 4px", cursor: "pointer", fontFamily: "inherit", fontSize: 14, fontWeight: 700, color: T.inkFaint, whiteSpace: "nowrap" }}>Sign out</button>
    </div>
  </div></HellooScreen>;
}

function useHellooBack(depth, closeTop) {
  const state = useRefH9({ depth: 0, ignore: 0 });
  const closeRef = useRefH9(closeTop);
  closeRef.current = closeTop;
  useEffectH9(() => {
    const onPop = (e) => {
      const st = state.current;
      if (st.ignore > 0) { st.ignore -= 1; return; }
      // (29 Nov) A step that lands on Helloo's own top entry took away
      // somebody else's — a GLOOBAL sheet (the symbols or inviting
      // explanation) that keeps its own Back entry and has just closed
      // itself. Nothing of Helloo's closes for it.
      const at = (e && e.state && Number(e.state.helloo)) || 0;
      if (st.depth > 0 && at >= st.depth) return;
      // A real Back: the browser has already stepped one entry down.
      st.depth = Math.max(0, st.depth - 1);
      // "keep": nothing may close (a call is on) — put the step back, so
      // the next Back lands here again instead of leaving Helloo.
      if (closeRef.current() === "keep") { window.history.pushState({ helloo: st.depth + 1 }, ""); st.depth += 1; }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffectH9(() => {
    const st = state.current;
    if (depth > st.depth) {
      for (let i = st.depth; i < depth; i += 1) window.history.pushState({ helloo: i + 1 }, "");
      st.depth = depth;
    } else if (depth < st.depth) {
      // Closed by the app itself: take its entries away without firing a close.
      st.ignore += 1;
      window.history.go(-(st.depth - depth));
      st.depth = depth;
    }
  }, [depth]);
}

function HellooRoot() {
  // ── Theme ────────────────────────────────────────────────────────────
  const [, setThemeTick] = useStateH9(0);
  const [themeKey, setThemeKey] = useStateH9(() => { const k = hellooSavedTheme(); applyHellooTheme(k); return k; });
  // The colours actually on screen: the app's, or an open chat's own.
  const shownThemeRef = useRefH9("");
  // The phone's status bar takes the app's own background colour.
  useEffectH9(() => {
    try {
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) { meta = document.createElement("meta"); meta.name = "theme-color"; document.head.appendChild(meta); }
      meta.content = T.bg;
    } catch (e) { /* no DOM */ }
  }, [themeKey]);
  // "Install Helloo": Chrome and Android offer it through this event; on an
  // iPhone it is Share → Add to Home Screen, which the row explains.
  const [installEvent, setInstallEvent] = useStateH9(null);
  const standalone = typeof window !== "undefined" && (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true);
  useEffectH9(() => {
    const keep = (e) => { e.preventDefault(); setInstallEvent(e); };
    window.addEventListener("beforeinstallprompt", keep);
    return () => window.removeEventListener("beforeinstallprompt", keep);
  }, []);
  const pickTheme = (k) => { applyHellooTheme(k); try { localStorage.setItem(HELLOO_THEME_KEY, k); } catch (e) { /* private window */ } setThemeKey(k); setThemeTick((n) => n + 1); };

  // ── Sign-in ──────────────────────────────────────────────────────────
  const [user, setUser] = useStateH9(() => { const u = hellooSignedInUser(); hellooBootFace(u); applyHellooTheme(hellooSavedTheme()); return u; });
  // Messages written with no signal, waiting to go (hellooClient.jsx, "Kept
  // on this phone"); flushRef sends them when the connection is back.
  const outboxRef = useRefH9([]);
  const flushRef = useRefH9(() => {});
  const [online, setOnline] = useStateH9(() => hellooOnline());
  const [stage, setStage] = useStateH9(() => (hellooSignedInUser() ? "splash-in" : "splash"));
  // True right after a PIN sign-in on this open, so it is not asked twice.
  const hellooJustSignedIn = useRefH9(false);
  const [idValue, setIdValue] = useStateH9("");
  // A new phone for the account (server/lib/trustedDevice.js, 26 Dec 2026):
  // who is signing in and with which PIN, kept while the code is asked.
  const devPending = useRefH9(null);
  const [devCode, setDevCode] = useStateH9("");
  const [devSentTo, setDevSentTo] = useStateH9("");
  const [devError, setDevError] = useStateH9("");
  // Sign in by GLOOBAL ID or by mobile number (country code first).
  // How this phone last signed in (GLOOBAL ID or mobile number) is how the
  // sign-in screen opens next time.
  const [idMode, setIdModeRaw] = useStateH9(() => { try { return localStorage.getItem("helloo.signin.mode") === "id" ? "id" : "mobile"; } catch (e) { return "mobile"; } });
  const setIdMode = useCallbackH9((m) => { setIdModeRaw(m); try { localStorage.setItem("helloo.signin.mode", m); } catch (e) { /* ignore */ } }, []);
  // The mobile number is typed without its country code; the round flag
  // gives the code. The country this phone last signed in with comes back
  // next time (India until one is picked).
  const [idMobile, setIdMobile] = useStateH9("");
  const [idCountry, setIdCountryRaw] = useStateH9(() => {
    const list = typeof ALL_COUNTRIES === "object" ? ALL_COUNTRIES : [];
    let iso = "IN";
    try { iso = localStorage.getItem("helloo.signin.country") || "IN"; } catch (e) { /* ignore */ }
    return list.find((c) => c.iso === iso) || list.find((c) => c.iso === "IN") || null;
  });
  const setIdCountry = useCallbackH9((c) => { setIdCountryRaw(c); try { localStorage.setItem("helloo.signin.country", c.iso); } catch (e) { /* ignore */ } }, []);
  const idDial = (idCountry && idCountry.dialCode) || "+91";
  const signInAs = idMode === "mobile" ? `${idDial}${idMobile}` : idValue;
  const [pin, setPin] = useStateH9("");
  const [pinBusy, setPinBusy] = useStateH9(false);
  const [pinWaking, setPinWaking] = useStateH9(false);
  const [pinShown, setPinShown] = useStateH9(false);
  const pinInFlight = useRefH9(false);
  const [toast, setToast] = useStateH9("");
  // Something shared into Helloo from another app (screens/ShareIn.jsx).
  const [shareIn, setShareIn] = useStateH9(null);
  // A message being passed on (Forward): it goes as a pointer to the one
  // stored copy, never as new bytes (server: forwardOf).
  const [forwardOf, setForwardOf] = useStateH9(null);
  // WhatsApp history kept on this phone (screens/WaImport.jsx): what the
  // open chat has, and whether it is being read.
  const [waInfo, setWaInfo] = useStateH9(null);
  const [waOpen, setWaOpen] = useStateH9(false);
  // Who this account can be here: itself, and each shop it runs.
  const [faces, setFaces] = useStateH9(null);
  // Shops whose team this person is on (Business chat): Me → Shop inbox.
  const [bizTeams, setBizTeams] = useStateH9([]);
  useEffectH9(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(""), 2600); return () => clearTimeout(t); }, [toast]);
  useEffectH9(() => {
    if (stage !== "splash" && stage !== "splash-in") return undefined;
    if (stage === "splash" && typeof GloobalApi === "object") GloobalApi.warmUp();
    // A first-time splash carries words to read, so it stays longer.
    const t = setTimeout(() => setStage(stage === "splash" ? "id" : "app"), stage === "splash" ? HELLOO_SPLASH_MS : 1200);
    return () => clearTimeout(t);
  }, [stage]);

  // Why this phone was last signed out, shown on the welcome screen.
  const [outNote, setOutNote] = useStateH9("");
  const signOut = useCallbackH9((message) => {
    try { gloobalSessionClear(); } catch (e) { /* ignore */ }
    // Nothing of this account stays on the phone (chats kept for no signal).
    hellooKeepClear();
    outboxRef.current = [];
    hellooFaceLoad("");
    setFaces(null);
    setUser(null);
    setPin("");
    setIdValue("");
    setIdMobile("");
    setStage("id");
    if (message) setToast(message);
  }, []);
  useEffectH9(() => {
    // Say why, in words, and keep the server's own reason and the call that
    // was refused on screen: a sign-out nobody can explain cannot be fixed.
    const expired = (event) => {
      const d = (event && event.detail) || {};
      const words = d.reason === "replaced" ? "Your GLOOBAL ID was opened in Helloo on another phone or browser, so this one was signed out. One ID works on one device at a time." : d.reason === "revoked" ? (d.why === "sign_out_others" ? "You chose \u201cSign out other phones\u201d in GLOOBAL, so Helloo here was signed out too." : d.why === "pin_reset" ? "Your PIN was reset, so this phone was signed out." : d.why === "pin_change" ? "Your PIN was changed, so this phone was signed out." : "Your PIN was changed, or other phones were signed out from GLOOBAL, so this phone was signed out.") : d.reason === "expired" ? "It has been a while, so this phone was signed out." : d.reason === "no_account" ? "This account was not found on the server." : "The server did not accept this sign-in.";
      try { if (typeof GLOOBAL_SIGNED_OUT_WHY_KEY === "string") localStorage.removeItem(GLOOBAL_SIGNED_OUT_WHY_KEY); } catch (e) { /* private mode */ }
      // Plain words only (25 Dec 2026): the reason and the refused call
      // ("revoked · /api/helloo/photos?as=self") go to the console for
      // whoever debugs it, not onto the person's screen.
      try { console.warn("Helloo signed out:", [d.reason, d.why, d.path].filter(Boolean).join(" · ")); } catch (e) { /* ignore */ }
      setOutNote(`${words} Sign in again.`);
      signOut("Signed out · sign in again");
    };
    window.addEventListener(GLOOBAL_SESSION_EXPIRED_EVENT, expired);
    // Signed out before this was listening (Helloo opened fresh after a
    // sign-in on another device, 23 Dec 2026): say it now, once.
    try {
      if (typeof GLOOBAL_SIGNED_OUT_WHY_KEY === "string" && localStorage.getItem(GLOOBAL_SIGNED_OUT_WHY_KEY) === "replaced") {
        localStorage.removeItem(GLOOBAL_SIGNED_OUT_WHY_KEY);
        setOutNote("Your GLOOBAL ID was opened in Helloo on another phone or browser, so this one was signed out. One ID works on one device at a time. Sign in again.");
      }
    } catch (e) { /* private mode */ }
    return () => window.removeEventListener(GLOOBAL_SESSION_EXPIRED_EVENT, expired);
  }, [signOut]);

  const submitPin = (value) => signInWith(signInAs, value);
  // Signed in by fingerprint / face (HellooFingerprintStep): the same last
  // steps as a PIN sign-in.
  const signedInByFinger = (signedIn) => {
    const earned = gloobalAuthToken();
    gloobalSessionSave(signedIn, signedIn.mobileNumber || "", false);
    if (earned && gloobalAuthToken() !== earned) gloobalAuthTokenSave(earned);
    hellooFaceLoad(signedIn.accountId);
    setUser(signedIn);
    hellooJustSignedIn.current = true;
    setStage("back");
  };
  // Signing in, with whatever says who: the PIN step's number or ID, or the
  // ID somebody has just made in Helloo (GloobalJoinFlow). True when signed in.
  const signInWith = async (identifier, value, deviceCode = "") => {
    if (pinInFlight.current || String(value || "").length !== HELLOO_PIN_LENGTH) return false;
    pinInFlight.current = true;
    setPinBusy(true);
    // Render's free plan sleeps; after a few seconds say so instead of
    // looking frozen.
    const waking = setTimeout(() => setPinWaking(true), 5000);
    try {
      const { user: signedIn } = await GloobalApi.login(identifier, value, { deviceCode });
      devPending.current = null;
      setDevCode("");
      setDevError("");
      // The token this sign-in just earned. Saving the session drops it when
      // the phone still holds an old session of a DIFFERENT account, which
      // left the person signed in with no token: every request refused.
      const earned = gloobalAuthToken();
      gloobalSessionSave(signedIn, signedIn.mobileNumber || "", false);
      if (earned && gloobalAuthToken() !== earned) gloobalAuthTokenSave(earned);
      hellooFaceLoad(signedIn.accountId);
      setUser(signedIn);
      setPin("");
      hellooJustSignedIn.current = true;
      setStage("back");
      return true;
    } catch (err) {
      const why = err && err.body && err.body.code;
      // A new phone: send the code to the account's own number and ask for it.
      if (why === "new_device" || why === "new_device_code_expired" || why === "new_device_code_locked") {
        devPending.current = { identifier, pin: value };
        try {
          const { sentTo } = await GloobalApi.sendDeviceCode(identifier);
          setDevSentTo(sentTo || (err.body && err.body.sentTo) || "your number");
          setDevCode("");
          setDevError("");
          setStage("devcode");
        } catch (sendErr) {
          setToast((sendErr && sendErr.message) || "Could not send the code. Try again.");
        }
        return false;
      }
      if (why === "new_device_code_wrong") {
        setDevCode("");
        setDevError((err && err.message) || "That code is not right.");
        return false;
      }
      setPin("");
      setToast((err && err.message) || "Could not sign in. Try again.");
      return false;
    } finally {
      clearTimeout(waking);
      pinInFlight.current = false;
      setPinBusy(false);
      setPinWaking(false);
    }
  };

  // ── Data ─────────────────────────────────────────────────────────────
  const signedIn = Boolean(user) && stage === "app";
  // ── Fingerprint, face, PIN: GLOOBAL's own checks ─────────────────────
  // The account already chose how it confirms a payment in GLOOBAL (PIN,
  // the phone's fingerprint / Face ID, or the face check); Helloo follows
  // the same choice. The PIN is always behind it.
  const security = (user && user.securitySettings) || null;
  // The account's "Shuffle PIN keys" choice, the same as in GLOOBAL.
  useEffectH9(() => { gloobalPinShuffleFromAccount(user); }, [security && security.pinShuffle]);
  useEffectH9(() => {
    if (!user) return;
    if (typeof gloobalSetBiometricSymbolId === "function") gloobalSetBiometricSymbolId(user.symbolId);
    if (typeof gloobalSetPaymentCheck === "function") gloobalSetPaymentCheck((security && security.paymentCheck) || "pin");
    if (typeof gloobalSetBiometricLoginEnabled === "function") gloobalSetBiometricLoginEnabled(security ? security.biometricLogin !== false : true);
  }, [user && user.symbolId, security && security.paymentCheck, security && security.biometricLogin]);
  // The PIN behind every such check, asked for from one place.
  const [pinFallback, setPinFallback] = useStateH9(null);
  useEffectH9(() => {
    if (typeof gloobalRegisterPinFallbackHost !== "function") return undefined;
    gloobalRegisterPinFallbackHost((opts) => new Promise((resolve) => setPinFallback({ reason: (opts && opts.pinReason) || "Confirm it's you with your PIN.", resolve })));
    return () => gloobalRegisterPinFallbackHost(null);
  }, []);
  const resolvePinFallback = (ok) => { if (pinFallback) pinFallback.resolve(ok); setPinFallback(null); };
  // Locked after more than five minutes away: fingerprint or Face ID where
  // this phone has it for Helloo, else the PIN. Never unlocked without one.
  const [locked, setLocked] = useStateH9(false);
  const [unlocking, setUnlocking] = useStateH9(false);
  const [lockNote, setLockNote] = useStateH9("");
  // Still locked? A check that answers late (after "Use PIN" already opened
  // Helloo) must not then open a PIN pad over the open app.
  const lockedRef = useRefH9(false);
  lockedRef.current = locked;
  const pinOpenRef = useRefH9(false);
  pinOpenRef.current = Boolean(pinFallback);
  const unlock = useCallbackH9(async () => {
    if (typeof requireBiometric !== "function") { setLocked(false); return; }
    setUnlocking(true); setLockNote("");
    let ok = false;
    const pinIfStillLocked = (o) => (lockedRef.current && !pinOpenRef.current && typeof gloobalPinFallbackHost === "function" ? gloobalPinFallbackHost(o) : Promise.resolve(false));
    try { ok = await requireBiometric({ symbolId: user && user.symbolId, pinReason: "Confirm it's you to open Helloo.", onPinFallback: pinIfStillLocked, onBiometricError: (why) => setLockNote(why || "") }); } catch (e) { ok = false; }
    setUnlocking(false);
    if (!lockedRef.current) return;
    if (ok) { setLocked(false); setLockNote(""); if (typeof gloobalMarkAway === "function") gloobalMarkAway(); }
    else setLockNote((n) => n || "That didn't work. Try again or use your PIN.");
  }, [user && user.symbolId]);
  useEffectH9(() => {
    if (!signedIn || typeof document === "undefined" || typeof gloobalAwayRecently !== "function") return undefined;
    const awayKey = typeof GLOOBAL_LAST_AWAY_KEY === "string" ? GLOOBAL_LAST_AWAY_KEY : "";
    const wasAway = () => { try { return Boolean(awayKey && localStorage.getItem(awayKey)); } catch (e) { return false; } };
    // Never in the middle of a call (26 Nov): coming back to Helloo to a
    // PIN or fingerprint prompt over a call is how calls got lost.
    const check = () => { if (callRef.current && callRef.current.state !== "ended") return; if (wasAway() && !gloobalAwayRecently()) setLocked(true); };
    // A cold open counts: the page was closed, however long ago.
    if (!hellooJustSignedIn.current) check();
    hellooJustSignedIn.current = false;
    const onVis = () => { if (document.visibilityState === "hidden") gloobalMarkAway(); else check(); };
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", gloobalMarkAway);
    return () => { document.removeEventListener("visibilitychange", onVis); window.removeEventListener("pagehide", gloobalMarkAway); };
  }, [signedIn]);
  // Nobody has to tap: the check starts when the lock shows, and again when
  // Helloo comes back to the front still locked.
  const unlockBusy = useRefH9(false);
  unlockBusy.current = unlocking || Boolean(pinFallback);
  useEffectH9(() => {
    if (!locked) return undefined;
    if (!unlockBusy.current) unlock();
    const onBack = () => { if (document.visibilityState === "visible" && lockedRef.current && !unlockBusy.current) unlock(); };
    document.addEventListener("visibilitychange", onBack);
    return () => document.removeEventListener("visibilitychange", onBack);
  }, [locked]);
  const [photos, setPhotos] = useStateH9({});
  const [contactCards, setContactCards] = useStateH9(null);
  // The round dial button, pressed on the dial screen, brings its pad back.
  const [dialPadTick, setDialPadTick] = useStateH9(0);
  const [chatRows, setChatRows] = useStateH9(null);
  const [threads, setThreads] = useStateH9({});
  // Groups (screens/Groups.jsx): the invites waiting for you, a group being
  // made ({ kind, busy, error }), the info of the open group ({ chatId,
  // info, error }), a member picked in it, and a rename in progress.
  const [groupInvites, setGroupInvites] = useStateH9([]);
  const [groupNew, setGroupNew] = useStateH9(null);
  const [groupInfo, setGroupInfo] = useStateH9(null);
  const [groupMember, setGroupMember] = useStateH9(null);
  const [groupRename, setGroupRename] = useStateH9(null);
  const [inviteBusy, setInviteBusy] = useStateH9("");
  const loadInvites = useCallbackH9(() => hellooApi.groupInvites().then((r) => setGroupInvites(r.invites || [])).catch(() => {}), []);
  const [loadError, setLoadError] = useStateH9("");
  const photosAsked = useRefH9(new Set());

  const askPhotos = useCallbackH9((cards) => {
    const ids = cards.filter((c) => c && c.hasPhoto && !photosAsked.current.has(c.accountId)).map((c) => c.accountId);
    if (user && user.accountId && !photosAsked.current.has(user.accountId)) ids.push(user.accountId);
    if (!ids.length) return;
    ids.forEach((id) => photosAsked.current.add(id));
    for (let i = 0; i < ids.length; i += 40) {
      hellooApi.photos(ids.slice(i, i + 40)).then((r) => setPhotos((p) => { const next = Object.assign({}, p, r.photos || {}); for (const id of Object.keys(r.logos || {})) next["logo:" + id] = r.logos[id]; return next; })).catch(() => ids.forEach((id) => photosAsked.current.delete(id)));
    }
  }, [user]);

  const refreshChats = useCallbackH9(async () => {
    try {
      const r = await hellooApi.chats();
      setChatRows(r.chats || []);
      askPhotos((r.chats || []).map((c) => c.person));
      setLoadError("");
    } catch (err) {
      if (!gloobalApiIsUnreachable(err)) setLoadError(err.message);
      else setLoadError(hellooOnline() ? "Waking the GLOOBAL server…" : "No internet · showing chats saved on this phone");
    }
  }, [askPhotos]);

  const refreshContacts = useCallbackH9(async () => {
    try {
      const r = await hellooApi.contacts();
      setContactCards(r.contacts || []);
      askPhotos(r.contacts || []);
    } catch (err) { /* chats show the error */ }
  }, [askPhotos]);
  // Save or unsave a contact. It is saved for you as a person, so it shows
  // on your personal side and on every shop of yours. The list flips at
  // once and goes back if the server says no.
  const saveContact = (p, on) => {
    if (!p || !p.accountId) return Promise.resolve();
    const who = p.handle || (p.accountName || p.name || "").split(" ")[0] || "They";
    const flip = (v) => setContactCards((list) => { const rows = list || []; return rows.some((c) => c.accountId === p.accountId) ? rows.map((c) => (c.accountId === p.accountId ? Object.assign({}, c, { saved: v }, v ? {} : { savedName: "" }) : c)) : rows; });
    flip(on);
    return hellooApi.saveContact(p.accountId, on).then(() => { setToast(on ? `${who} saved · on all your profiles` : `${who} unsaved`); if (!on) refreshChats(); return refreshContacts(); }).catch((err) => { flip(!on); setToast((err && err.message) || (on ? "Couldn't save them right now." : "Couldn't unsave them right now.")); });
  };

  useEffectH9(() => {
    if (!signedIn) return;
    refreshChats();
    refreshContacts();
  }, [signedIn, refreshChats, refreshContacts]);
  // ── Kept on this phone (30 Dec 2026) ──────────────────────────────────
  // The chats come up at once from the phone, then the server's answer
  // replaces them; what waited in the outbox is back on screen and goes.
  const keptOpened = useRefH9(false);
  useEffectH9(() => {
    if (!signedIn || keptOpened.current) return;
    keptOpened.current = true;
    hellooKeepGet(hellooKeepKey("chats")).then((kept) => {
      if (kept && Array.isArray(kept.rows) && kept.rows.length) setChatRows((rows) => rows || kept.rows);
    });
    hellooKeepGet(hellooKeepKey("outbox")).then((box) => {
      const list = Array.isArray(box) ? box.filter((x) => x && x.chatId && x.body && x.body.clientId) : [];
      if (!list.length) return;
      outboxRef.current = list.concat(outboxRef.current.filter((x) => !list.some((y) => y.body.clientId === x.body.clientId)));
      setThreads((all) => {
        const next = Object.assign({}, all);
        for (const x of list) {
          const t = next[x.chatId] || { messages: [] };
          if (t.messages.some((m) => m.clientId === x.body.clientId)) continue;
          next[x.chatId] = Object.assign({}, t, { messages: t.messages.concat([Object.assign({}, x.optimistic, { queued: true })]).sort((a, b) => new Date(a.at) - new Date(b.at)) });
        }
        return next;
      });
      flushRef.current();
    });
  }, [signedIn]);
  useEffectH9(() => {
    if (!signedIn || !chatRows) return undefined;
    const t = setTimeout(() => {
      hellooKeepSet(hellooKeepKey("chats"), { at: Date.now(), rows: hellooKeepRows(chatRows) });
      // A chat made private: its messages leave the phone too.
      chatRows.filter((c) => c && c.private).forEach((c) => hellooKeepDrop(hellooKeepKey("thread", c.id)));
    }, 800);
    return () => clearTimeout(t);
  }, [signedIn, chatRows]);
  useEffectH9(() => {
    if (!signedIn) return undefined;
    const goOnline = () => { setOnline(true); flushRef.current(); };
    const goOffline = () => setOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    const t = setInterval(() => { if (outboxRef.current.length) flushRef.current(); }, 20000);
    return () => { window.removeEventListener("online", goOnline); window.removeEventListener("offline", goOffline); clearInterval(t); };
  }, [signedIn]);

  // ── Sides: personal, or a shop this GLOOBAL ID runs ───────────────────
  // The account this Helloo is being right now: the shop's own account for
  // a further shop, otherwise the signed-in one. `user` stays the person
  // who signed in — money and the PIN are always theirs.
  const meId = hellooFaceNow.as && hellooFaceNow.as !== "self" ? hellooFaceNow.as : (user ? user.accountId : "");
  const activeFace = (faces || []).find((f) => f.as === hellooFaceNow.as) || null;
  // Your picture at the top: with shops, the "Message as" card; else Me.
  const openMeOrFaces = () => { if ((faces || []).length > 1) { refreshFaces(); setSheet("face-card"); } else setScreen("me"); };
  const switchFace = (as, url) => {
    if (!user) return;
    hellooFaceSave(user.accountId, as);
    // A clean start on the other side: nothing of this one is carried over.
    try { window.location.replace(url || "/"); } catch (e) { window.location.href = url || "/"; }
  };
  const refreshFaces = useCallbackH9(() => hellooApi.faces().then((r) => {
    const list = r.faces || [];
    setFaces(list);
    // Their faces for the "Message as" card: your photo and each shop's logo.
    if (list.length > 1) askPhotos(list.map((f) => ({ accountId: f.accountId, hasPhoto: true })));
    const as = hellooFaceNow.as;
    if (list.length <= 1) { if (as) hellooFaceSave(hellooFaceNow.account, ""); return; }
    // The side kept on this phone is gone (a shop was closed): personal.
    if (as && !list.some((f) => f.as === as)) { hellooFaceSave(hellooFaceNow.account, "self"); try { window.location.replace("/"); } catch (e) { /* ignore */ } return; }
    // First time here with a shop: ask which side to use.
    if (!as) setSheet((s) => s || "face-card");
  }).catch(() => {}), []);
  useEffectH9(() => { if (signedIn) refreshFaces(); }, [signedIn, refreshFaces]);
  // Opened a shop's profile from the "Message as" card: after the switch,
  // land on Me for it.
  useEffectH9(() => { if (!signedIn) return; let go = false; try { go = sessionStorage.getItem("helloo.openMe") === "1"; sessionStorage.removeItem("helloo.openMe"); } catch (e) { /* private window */ } if (go) setScreen("me"); }, [signedIn]);

  const me = useMemoH9(() => {
    const base = hellooMeFrom(user, user && photos[user.accountId]);
    if (!base || !activeFace || activeFace.kind !== "shop") return base;
    return Object.assign({}, base, { accountId: activeFace.accountId, id: activeFace.gloobalId, gloobalId: activeFace.gloobalId, name: activeFace.name, handle: activeFace.handle, photo: activeFace.primary ? base.photo : null });
  }, [user, photos, faces]);
  // (9 Dec) Someone you keep a private chat with stays in your contacts,
  // under their own name and number: the private chat has its own place,
  // and tapping them opens the everyday chat, new and empty the first time.
  const contacts = useMemoH9(() => (contactCards || []).map((c) => hellooPersonFrom(c, photos)), [contactCards, photos]);

  // ── Navigation ───────────────────────────────────────────────────────
  const [tab, setTab] = useStateH9("chats");
  const [socialCompose, setSocialCompose] = useStateH9(0);
  // How many things are open on top of the screen (components/hellooShell).
  const [backLayers, setBackLayers] = useStateH9(hellooBackLayers.list.length);
  useEffectH9(() => { const f = (n) => setBackLayers(n); hellooBackLayers.subs.add(f); setBackLayers(hellooBackLayers.list.length); return () => { hellooBackLayers.subs.delete(f); }; }, []);
  // A post tapped in a chat opens in Social.
  const [socialOpenPost, setSocialOpenPost] = useStateH9("");
  useEffectH9(() => {
    const go = (e) => { const id = e && e.detail; if (!id) return; setOpenId(null); setSheet(null); setScreen(null); setTab("social"); setSocialOpenPost(String(id)); };
    window.addEventListener("helloo:open-post", go);
    return () => window.removeEventListener("helloo:open-post", go);
  }, []);
  // A shared collection tapped in a chat (or opened by its link) opens in Social.
  const [socialOpenShelf, setSocialOpenShelf] = useStateH9("");
  useEffectH9(() => {
    const go = (e) => { const id = e && e.detail; if (!id) return; setOpenId(null); setSheet(null); setScreen(null); setTab("social"); setSocialOpenShelf(String(id)); };
    window.addEventListener("helloo:open-collection", go);
    return () => window.removeEventListener("helloo:open-collection", go);
  }, []);
  const [dialSaving, setDialSaving] = useStateH9(false);
  const [openId, setOpenId] = useStateH9(null);
  const [screen, setScreen] = useStateH9(null);
  const [sheet, setSheet] = useStateH9(null);
  // Is this person on a shop's team? Asked each time Me opens (Business chat).
  useEffectH9(() => { if (screen !== "me" || !user) return undefined; let live = true; hellooBizApi.teams().then((r) => { if (live) setBizTeams((r && r.shops) || []); }).catch(() => {}); return () => { live = false; }; }, [screen, user]);
  // Games in a chat (screens/Games.jsx): the tic-tac-toe message open as a
  // board, a move on its way, and Phal Kaat open.
  const [gameOpen, setGameOpen] = useStateH9(null);
  // A "Call back" tapped on a missed-call notification, waiting for the call list.
  const [pendingCallback, setPendingCallback] = useStateH9(null);
  const [gameBusy, setGameBusy] = useStateH9(false);
  const [gameErr, setGameErr] = useStateH9("");
  const [phalOpen, setPhalOpen] = useStateH9(false);
  const [wordOpen, setWordOpen] = useStateH9(false);
  const [sudokuOpen, setSudokuOpen] = useStateH9(false);
  const [emojiOpen, setEmojiOpen] = useStateH9(false);
  const [puzzleOpen, setPuzzleOpen] = useStateH9(null);
  // Chess ratings open (and for which group), and your rating for the
  // rated-or-friendly choice.
  const [ranksOpen, setRanksOpen] = useStateH9(null);
  const [chessRating, setChessRating] = useStateH9(null);
  // Each game's secret part for this phone (Bingo card, fleet, word), by message.
  const [gameMine, setGameMine] = useStateH9({});
  // The dial pad looks through the people you already have.
  useEffectH9(() => { if (sheet === "dial") refreshContacts(); }, [sheet === "dial"]);
  const [filter, setFilter] = useStateH9("all");
  const [query, setQuery] = useStateH9("");
  // GLOOBAL बाज़ार, a screen of its own (the bazaar button over New chat).
  const [bazaarQ, setBazaarQ] = useStateH9("");
  // A shop picked in Bazaar opens on its Helloo profile.
  const openBazaarShop = async (shop) => {
    try {
      const id = shop && shop.symbolId ? shop.symbolId : ((await GloobalApi.resolveCreatorHandle((shop && shop.handle) || "")) || {}).symbolId;
      if (!id) { setToast("Could not open that shop just now."); return; }
      openChatWith(id, true);
    } catch (err) { setToast("Could not open that shop just now."); }
  };
  // ── The pause after wrong tries ────────────────────────────────────────
  //
  // A private chat answers only to its whole saved name, and a short one
  // ("()+") could in principle be found by trying. So tries are counted:
  // text of three characters or more that sits in the box and is no
  // private chat's name is one miss, and after five in a row private chats
  // stop answering for a minute — to the right name too, so the pause
  // tells a guesser nothing. Ordinary chats are never paused.
  const [privateMisses, setPrivateMisses] = useStateH9(0);
  const [privateLockUntil, setPrivateLockUntil] = useStateH9(() => { try { return Number(localStorage.getItem("helloo.privateLockUntil")) || 0; } catch (e) { return 0; } });
  const [, setLockTick] = useStateH9(0);
  const privateLocked = privateLockUntil > Date.now();
  useEffectH9(() => {
    if (!privateLocked) return undefined;
    const id = setTimeout(() => setLockTick((n) => n + 1), Math.max(500, privateLockUntil - Date.now() + 50));
    return () => clearTimeout(id);
  }, [privateLockUntil, privateLocked]);
  useEffectH9(() => {
    const typed = hellooNameKey(query);
    if (typed.length < HELLOO_PRIVATE_NAME_MIN || privateLocked) return undefined;
    if (!(chatRows || []).some((c) => c.private)) return undefined;
    const id = setTimeout(() => {
      if (hellooIsPrivateName(chatRows, query)) { setPrivateMisses(0); return; }
      setPrivateMisses((n) => {
        if (n + 1 < 5) return n + 1;
        const until = Date.now() + 60000;
        try { localStorage.setItem("helloo.privateLockUntil", String(until)); } catch (e) { /* private window */ }
        setPrivateLockUntil(until);
        return 0;
      });
    }, 1500);
    return () => clearTimeout(id);
  }, [query, privateLocked, chatRows]);
  const openIdRef = useRefH9(null);
  openIdRef.current = openId;

  // ── Chat essentials state ───────────────────────────────────────────
  const [typing, setTyping] = useStateH9({}); // chatId -> until (ms)
  const [presence, setPresence] = useStateH9({}); // accountId -> { online, lastSeenAt }
  const [blocked, setBlocked] = useStateH9(null); // [card] once loaded
  const [replyTo, setReplyTo] = useStateH9(null); // { chatId, id, who, preview }
  const [held, setHeld] = useStateH9(null); // the message whose actions are open
  const [heldChat, setHeldChat] = useStateH9(null); // the chat row whose actions are open
  const [photoView, setPhotoView] = useStateH9(null); // url of a photo open full-screen
  const [photoMeta, setPhotoMeta] = useStateH9(null); // { id, kind, fx, canSave, mine, once } of what is open
  const [snapCam, setSnapCam] = useStateH9(false);
  const [snapBusy, setSnapBusy] = useStateH9(null);
  // The media of the chat whose profile is open: { chatId, loading, list, counts }.
  const [profileMedia, setProfileMedia] = useStateH9(null);
  const [mediaFilter, setMediaFilter] = useStateH9("all");
  const [watchAsk, setWatchAsk] = useStateH9(null); // { go } while the first-open warning is up
  // A GLOOBAL code found in the open photo: { status: "looking" | "found" |
  // "none", gloobalId, person }. Read the moment a photo opens, so a code
  // somebody shared in a chat is one tap from paying.
  const [photoQr, setPhotoQr] = useStateH9(null);
  const scanFileRef = useRefH9(null);
  // For you or Explore: Explore shows only its reels button, not the side menu.
  const [socialView, setSocialView] = useStateH9("feed");
  // On Explore, Social's own swipe (back to For you) is the only one.
  const tabSwipe = useHellooTabSwipe(tab === "social" && socialView === "explore" ? "explore" : tab, (t) => { setTab(t); setSheet(null); });
  // The person behind a call in Recents, on the same card Contacts opens.
  const [callCard, setCallCard] = useStateH9(null);
  const [mediaUrls, setMediaUrls] = useStateH9({}); // messageId -> object URL
  const mediaAsked = useRefH9(new Set());
  const liveSend = useRefH9(null);
  const typingSentAt = useRefH9(0);
  const galleryRef = useRefH9(null);
  const cameraRef = useRefH9(null);
  useEffectH9(() => {
    const ids = Object.keys(typing);
    if (!ids.length) return undefined;
    const t = setTimeout(() => setTyping((all) => { const now = Date.now(); const next = {}; for (const k of Object.keys(all)) if (all[k] > now) next[k] = all[k]; return next; }), 1000);
    return () => clearTimeout(t);
  }, [typing]);
  const isBlocked = (accountId) => Boolean((blocked || []).some((b) => b.accountId === accountId));
  const refreshBlocked = useCallbackH9(() => hellooApi.blocked().then((r) => setBlocked(r.people || [])).catch(() => {}), []);
  useEffectH9(() => { if (signedIn) refreshBlocked(); }, [signedIn, refreshBlocked]);

  // ── Pay to reach state ─────────────────────────────────────────────
  const [myReach, setMyReach] = useStateH9(null); // GET /api/helloo/reach
  const [reachCards, setReachCards] = useStateH9({}); // accountId -> { rule, askPending }
  const [asks, setAsks] = useStateH9([]);
  const [priceGate, setPriceGate] = useStateH9(null); // { chatId, body, person, rule, balance }
  const [reachPin, setReachPin] = useStateH9(null); // waiting for the PIN to pay a price
  const [askText, setAskText] = useStateH9("");
  const [giveBack, setGiveBack] = useStateH9({ percent: 50, busy: false });
  const [giveBackPin, setGiveBackPin] = useStateH9(null);
  const [earnings, setEarnings] = useStateH9(null);
  // Paid to reach me, by month: "" is this month, else "YYYY-MM".
  const [earningsMonth, setEarningsMonth] = useStateH9("");
  const earningsFromMe = useRefH9(false);
  const thisMonth = () => { const d = new Date(); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const openEarnings = (month) => {
    const m = month && month !== thisMonth() ? month : "";
    setEarningsMonth(m);
    setEarnings(null);
    hellooApi.earnings(m).then(setEarnings).catch((err) => setToast(err.message));
    setScreen("earnings");
  };
  const stepMonth = (by) => { const [y, mo] = (earningsMonth || thisMonth()).split("-").map(Number); const d = new Date(Date.UTC(y, mo - 1 + by, 1)); openEarnings(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`); };
  const monthLabel = (m) => { const [y, mo] = (m || thisMonth()).split("-").map(Number); return new Date(Date.UTC(y, mo - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }); };
  // Privacy: my photo, nothing, or an emoji in its place.
  const setPicture = (picture) => {
    const before = myReach && myReach.picture;
    setMyReach((r) => (r ? Object.assign({}, r, { picture }) : r));
    hellooApi.saveReach({ picture }).then(() => setToast(picture.mode === "photo" ? "People see your photo" : picture.mode === "emoji" ? `People see ${picture.emoji} instead of your photo` : "Your photo is hidden · people see your initials")).catch((err) => { setMyReach((r) => (r ? Object.assign({}, r, { picture: before }) : r)); setToast(err.message); });
  };
  // Privacy: hide when I am online and when I was last seen.
  // Me → Notifications → Show message text (11 Dec): off, a notification
  // says who wrote, never what.
  const setPushText = (show) => {
    setMyReach((r) => (r ? Object.assign({}, r, { pushText: show }) : r));
    hellooApi.saveReach({ pushText: show }).then(() => setToast(show ? "Notifications show the message" : "Notifications show only who it's from")).catch((err) => { setMyReach((r) => (r ? Object.assign({}, r, { pushText: !show }) : r)); setToast(err.message); });
  };
  const setHideLastSeen = (hide) => {
    setMyReach((r) => (r ? Object.assign({}, r, { hideLastSeen: hide }) : r));
    hellooApi.saveReach({ hideLastSeen: hide }).then(() => setToast(hide ? "Nobody sees when you're online now" : "People you chat with see when you're online")).catch((err) => { setMyReach((r) => (r ? Object.assign({}, r, { hideLastSeen: !hide }) : r)); setToast(err.message); });
  };
  const agreedRef = useRefH9(new Set());
  // No PIN is remembered between payments. It used to be, for five minutes
  // (paid messages and paid calls), so a second payment went through with no
  // PIN pad at all: the founder saw it as "sometimes it skips the PIN"
  // (21 Dec 2026). An account set to PIN is asked for it every time.
  const reachSaveTimer = useRefH9(null);
  const refreshMyReach = useCallbackH9(() => hellooApi.reach().then((r) => { if (r && r.people && r.business) setMyReach(r); }).catch(() => {}), []);
  const refreshMyReachRef = useRefH9(refreshMyReach);
  refreshMyReachRef.current = refreshMyReach;
  const refreshAsks = useCallbackH9(() => hellooApi.asks().then((r) => setAsks(r.asks || [])).catch(() => {}), []);
  const refreshCard = useCallbackH9((accountId) => {
    if (!accountId) return Promise.resolve(null);
    return hellooApi.reachCard(accountId).then((r) => { setReachCards((all) => Object.assign({}, all, { [accountId]: { rule: r.rule, askPending: r.askPending } })); return r; }).catch(() => null);
  }, []);
  // Apps that message this person, only with their yes (screens/AppsInbox.jsx).
  const [appsInbox, setAppsInbox] = useStateH9(null);
  const [schoolCode, setSchoolCode] = useStateH9("");
  const refreshApps = useCallbackH9(() => (typeof hellooAppsApi !== "undefined" ? hellooAppsApi.inbox().then(setAppsInbox).catch(() => {}) : Promise.resolve()), []);
  useEffectH9(() => { if (signedIn) { refreshMyReach(); refreshAsks(); refreshApps(); } }, [signedIn, refreshMyReach, refreshAsks, refreshApps]);
  const allowedIds = new Set(((myReach && myReach.allowed) || []).map((p) => p.accountId));

  // ── Threads ──────────────────────────────────────────────────────────
  const mergeMessages = (list, incoming) => {
    const out = list.slice();
    for (const m of incoming) {
      const at = out.findIndex((x) => (m.id && x.id === m.id) || (m.clientId && x.clientId === m.clientId && x.from === m.from));
      if (at >= 0) out[at] = Object.assign({}, out[at], m, { failed: false });
      else out.push(m);
    }
    return out.sort((a, b) => new Date(a.at) - new Date(b.at));
  };

  const loadThread = useCallbackH9(async (chatId, older) => {
    // Opened with nothing on screen yet: what this phone kept comes first.
    if (!older && !threads[chatId]) {
      hellooKeepGet(hellooKeepKey("thread", chatId)).then((kept) => {
        if (!kept || !Array.isArray(kept.messages) || !kept.messages.length) return;
        setThreads((all) => (all[chatId] && all[chatId].loaded ? all : Object.assign({}, all, { [chatId]: { chat: (all[chatId] && all[chatId].chat) || kept.chat, messages: mergeMessages(kept.messages, (all[chatId] && all[chatId].messages) || []), more: true, loaded: false, kept: true } })));
      });
    }
    const current = threads[chatId];
    const before = older && current && current.messages.length ? current.messages.find((m) => m.id) : null;
    try {
      const r = await hellooApi.messages(chatId, before ? before.at : null);
      setThreads((all) => {
        const prev = all[chatId] || { messages: [] };
        return Object.assign({}, all, { [chatId]: { chat: r.chat, messages: mergeMessages(prev.messages, r.messages || []), more: older ? r.more : (prev.loaded ? prev.more : r.more), loaded: true } });
      });
      askPhotos([r.chat && r.chat.person]);
      const who = r.chat && r.chat.person && r.chat.person.accountId;
      if (who && !older) refreshCard(who);
      if (who && !older) hellooApi.presence(who).then((pr) => setPresence((all) => Object.assign({}, all, { [who]: { online: pr.online, lastSeenAt: pr.lastSeenAt } }))).catch(() => {});
    } catch (err) {
      setToast(gloobalApiIsUnreachable(err) ? (hellooOnline() ? "Waking the GLOOBAL server…" : "No internet · showing messages saved on this phone") : err.message);
    }
  }, [threads, askPhotos]);
  // Each chat's latest messages, kept on this phone (never a private chat,
  // never a see-once photo or clip).
  const keptThreads = useRefH9({});
  useEffectH9(() => {
    if (!signedIn) return undefined;
    const t = setTimeout(() => {
      const privateIds = new Set((chatRows || []).filter((c) => c && c.private).map((c) => c.id));
      Object.keys(threads).forEach((chatId) => {
        const th = threads[chatId];
        if (!th || !th.loaded || keptThreads.current[chatId] === th) return;
        keptThreads.current[chatId] = th;
        if (privateIds.has(chatId) || (th.chat && th.chat.private)) { hellooKeepDrop(hellooKeepKey("thread", chatId)); return; }
        const msgs = hellooKeepMessages(th.messages);
        if (msgs.length) hellooKeepSet(hellooKeepKey("thread", chatId), { at: Date.now(), chat: th.chat || null, messages: msgs });
      });
    }, 1000);
    return () => clearTimeout(t);
  }, [signedIn, threads, chatRows]);

  const markRead = useCallbackH9((chatId) => {
    setChatRows((rows) => (rows || []).map((c) => (c.id === chatId ? Object.assign({}, c, { unread: 0 }) : c)));
    hellooApi.read(chatId).catch(() => {});
  }, []);

  // Set when a chat or profile was opened from the Contacts list, so Back
  // lands on Contacts again instead of the home list.
  const backToContactsRef = useRefH9(false);
  const openChat = useCallbackH9((chatId) => {
    backToContactsRef.current = false;
    setFreshFrom((f) => (f[chatId] ? Object.assign({}, f, { [chatId]: 0 }) : f));
    setOpenId(chatId);
    setSheet(null);
    setReplyTo(null);
    loadThread(chatId, false);
    markRead(chatId);
  }, [loadThread, markRead]);

  // `face` is "self" when it was the person who was found (by their mobile
  // number), not the shop the same account runs.
  // A chat you keep private, reached by their GLOOBAL ID (not its name),
  // opens as a fresh chat: nothing before now, their own name at the top.
  // Only typing its whole name shows the private chat itself.
  const [freshFrom, setFreshFrom] = useStateH9({});
  // Releasing a private chat once: { chatId, pin, busy, error, mode: "give" | "take" }.
  const [release, setRelease] = useStateH9(null);
  const runRelease = async () => {
    if (!release || release.busy || !release.pin) return;
    setRelease(Object.assign({}, release, { busy: true, error: "" }));
    try {
      if (release.mode === "give") {
        await hellooApi.releaseChat(release.chatId, release.pin);
        setSheet(null); setRelease(null); refreshChats();
        setToast("Released · they have 10 minutes to open it");
      } else {
        await hellooApi.openReleased(release.chatId, release.pin);
        const row = (chatRows || []).find((c) => c.id === release.chatId);
        setSheet(null); setRelease(null);
        openChat(release.chatId);
        // They must give it a name again before reading it: private again.
        if (row) setTimeout(() => openNameEdit(row, true), 50);
      }
    } catch (err) {
      setRelease((now) => (now ? Object.assign({}, now, { busy: false, pin: "", error: (err && err.message) || "That didn't work. Try again." }) : now));
    }
  };
  // draft: a line put in the message box, for the person to send (Work: applying).
  const openChatWith = useCallbackH9(async (who, profile, fromContacts, face, draft) => {
    try {
      const r = await hellooApi.open(who, face);
      const chat = r && r.chat;
      if (!chat || !chat.id) throw new Error("Could not open that chat.");
      const keptPrivate = Boolean(chat.private || (chatRows || []).some((c) => c.id === chat.id && c.private));
      setThreads((all) => (all[chat.id] ? all : Object.assign({}, all, { [chat.id]: { chat, messages: [], more: false, loaded: false } })));
      setScreen(profile ? "contact" : null);
      setSheet(null);
      openChat(chat.id);
      if (draft) setDrafts((d) => Object.assign({}, d, { [chat.id]: String(draft).slice(0, 2000) }));
      if (keptPrivate) setFreshFrom((f) => Object.assign({}, f, { [chat.id]: Date.now() }));
      backToContactsRef.current = Boolean(fromContacts);
      refreshContacts();
    } catch (err) {
      setToast(err.message || "Could not open that chat.");
    }
  }, [openChat]);

  // Deep links (a notification, a scanned QR) once signed in.
  useEffectH9(() => {
    if (!signedIn) return;
    const link = hellooDeepLink();
    if (!link) return;
    // The link decides where Helloo opens, not "whatever happened last"
    // below: the address is cleared here, so that check can't see it.
    openedOnLatest.current = true;
    hellooClearDeepLink();
    if (link.requests) { setScreen("requests"); return; }
    if (link.apps) { refreshApps(); setScreen(link.apps === "1" ? "apps" : `app:${link.apps}`); return; }
    if (link.school) { setSchoolCode(link.school === "1" ? "" : link.school); setScreen("school"); return; }
    if (link.calls) { setTab("calls"); return; }
    if (link.collection) { setTab("social"); setSocialOpenShelf(link.collection); return; }
    if (link.post) { setTab("social"); setSocialOpenPost(link.boost ? `boost:${link.post}` : link.post); return; }
    if (link.social) { setTab("social"); return; }
    // "Call back" from a missed call: the call rings once the call list is in.
    if (link.callback) { setTab("calls"); setPendingCallback({ chatId: link.callback, video: link.video }); return; }
    if (link.chatId) {
      openChat(link.chatId);
      // "Play" on a game notification: its board opens over the chat.
      if (link.game) { setGameErr(""); setGameOpen(link.game); }
      // "Reply" on a notification where the phone can't type in it: the
      // chat opens with the message box ready.
      if (link.reply) setTimeout(() => { try { const box = document.querySelector('[aria-label="Message"]'); if (box) box.focus(); } catch (e) { /* ignore */ } }, 900);
    }
    else if (link.gloobalId && link.gloobalId !== user.symbolId) openChatWith(link.gloobalId);
  }, [signedIn]);

  // No open links: fetch the view pass for people's pictures as soon as
  // Helloo is signed in (GLOOBAL features/viewpass), with Helloo's client.
  useEffectH9(() => {
    if (!signedIn) return;
    gloobalViewPassUse(hellooHttp);
    gloobalViewPassRefresh();
  }, [signedIn]);

  // Shared in from another app: read it once, then "Send to…".
  useEffectH9(() => {
    if (!signedIn) return undefined;
    let live = true;
    hellooReadShareIn().then((got) => { if (!live || !got) return; hellooClearDeepLink(); setShareIn(got); });
    return () => { live = false; };
  }, [signedIn]);
  useEffectH9(() => {
    setWaOpen(false);
    if (!openId) { setWaInfo(null); return undefined; }
    try { const raw = localStorage.getItem("helloo.wa." + openId); setWaInfo(raw ? JSON.parse(raw) : null); } catch (e) { setWaInfo(null); }
    return undefined;
  }, [openId]);
  const importWa = async (row, meName) => {
    const got = shareIn && shareIn.wa;
    if (!got) return;
    try {
      const record = hellooWaRecord(got, meName);
      await hellooWaPut(row.id, record);
      const info = { counts: record.counts, from: record.messages[0] && record.messages[0].at, to: record.messages.length ? record.messages[record.messages.length - 1].at : null };
      try { localStorage.setItem("helloo.wa." + row.id, JSON.stringify(info)); } catch (e) { /* the row just won't show */ }
      setShareIn(null);
      setScreen(null);
      openChat(row.id);
      setWaInfo(info);
      setToast(`WhatsApp history imported · ${record.counts.messages.toLocaleString("en-IN")} messages`);
    } catch (err) {
      setToast((err && err.message) || "Couldn't import that chat");
    }
  };
  // Forward: the server makes the new message point at the original.
  const sendForward = async (row) => {
    const m = forwardOf;
    if (!m) return;
    try {
      await hellooApi.send(row.id, { clientId: hellooClientId(), forwardOf: m.id });
      setForwardOf(null);
      setToast(`Forwarded to ${(row.person && (row.person.handle || row.person.name)) || "the chat"}`);
      refreshChats && refreshChats();
    } catch (err) {
      setToast((err && err.message) || "Couldn't forward that");
    }
  };
  const sendShareIn = async (row) => {
    const got = shareIn;
    if (!got) return;
    try {
      setScreen(null);
      openChat(row.id);
      if (got.file) {
        const shot = await hellooCompressPhoto(got.file);
        deliver(row.id, { kind: "photo", image: shot.image, mime: shot.mime, width: shot.width, height: shot.height, text: got.text || "", localSrc: shot.preview });
      } else {
        deliver(row.id, { kind: "text", text: got.text });
      }
      setShareIn(null);
    } catch (err) {
      setToast((err && err.message) || "Couldn't send that");
    }
  };

  // ── Live ─────────────────────────────────────────────────────────────
  const live = useHellooLive(signedIn, (frame) => {
    // Something for another of this account's sides (a shop it runs while
    // this Helloo is personal, or the other way round). A call cannot
    // wait, so Helloo goes to that side to ring; anything else only
    // updates that side's count.
    if (frame.as && user && frame.type !== "ready" && frame.as !== meId) {
      if (frame.type === "call-incoming" && frame.call && !callRef.current) {
        switchFace(frame.as === user.accountId ? (frame.call.side === "shop" ? user.accountId : "self") : frame.as, `/?call=${encodeURIComponent(frame.call.id)}`);
      } else if (frame.type === "message") refreshFaces();
      return;
    }
    if (frame.type === "app_message") { refreshApps(); return; }
    if (frame.type === "message" && (faces || []).length > 1) refreshFaces();
    if (frame.type === "ready") {
      // Back after a drop: pick up whatever arrived meanwhile, and send what
      // was written with no signal.
      flushRef.current();
      refreshChats();
      if (openIdRef.current) loadThread(openIdRef.current, false);
      return;
    }
    if (frame.type === "message" && frame.message) {
      const m = frame.message;
      setThreads((all) => (all[m.chatId] ? Object.assign({}, all, { [m.chatId]: Object.assign({}, all[m.chatId], { messages: mergeMessages(all[m.chatId].messages, [m]) }) }) : all));
      const theirs = user && m.from !== meId;
      if (theirs) setTyping((all) => { if (!all[m.chatId]) return all; const next = Object.assign({}, all); delete next[m.chatId]; return next; });
      if (theirs && openIdRef.current === m.chatId && document.visibilityState === "visible") hellooApi.read(m.chatId).catch(() => {});
      refreshChats();
      return;
    }
    if (frame.type === "read") {
      const patch = (c) => (c && c.id === frame.chatId ? Object.assign({}, c, { theyReadAt: frame.at }) : c);
      setChatRows((rows) => (rows || []).map(patch));
      setThreads((all) => (all[frame.chatId] ? Object.assign({}, all, { [frame.chatId]: Object.assign({}, all[frame.chatId], { chat: patch(all[frame.chatId].chat) }) }) : all));
      return;
    }
    if (frame.type === "typing") {
      setTyping((all) => Object.assign({}, all, { [frame.chatId]: Date.now() + 5000 }));
      return;
    }
    if (frame.type === "presence") {
      setPresence((all) => Object.assign({}, all, { [frame.accountId]: { online: frame.online, lastSeenAt: frame.lastSeenAt } }));
      return;
    }
    if (frame.type === "update" && frame.message) {
      const m = frame.message;
      setThreads((all) => (all[m.chatId] ? Object.assign({}, all, { [m.chatId]: Object.assign({}, all[m.chatId], { messages: all[m.chatId].messages.map((x) => (x.id === m.id ? m : x)) }) }) : all));
      refreshChats();
      return;
    }
    if (frame.type === "release") { refreshChats(); return; }
    // Groups: invited (it waits on Home), added, or taken out.
    if (frame.type === "group-invite") { loadInvites(); setToast("You're invited to a group · it's on Home"); return; }
    if (frame.type === "group") {
      refreshChats();
      if (frame.change === "removed") {
        if (openIdRef.current === frame.chatId) { setScreen(null); setOpenId(null); }
        setToast("You were removed from a group");
      }
      return;
    }
    if (frame.type === "ask") {
      refreshAsks();
      return;
    }
    if (frame.type === "call-incoming" && frame.call) { onIncomingCall(frame.call); return; }
    if (frame.type === "call-update" && frame.call) {
      const c = callRef.current;
      if (c && c.id === frame.call.id) {
        if (frame.call.status === "ringing" && frame.call.reached && c.direction === "out") {
          // Their phone has it: "Ringing", not "Calling…".
          setCall((x) => (x && x.id === c.id && x.state === "ringing" ? Object.assign({}, x, { reached: true }) : x));
        } else if (frame.call.status === "answered" && c.direction === "out") {
          stopTone();
          setCall((x) => Object.assign({}, x, { state: "connecting" }, frame.call.paid ? { paid: frame.call.paid } : {}));
          // The offer went out while it rang; only if it didn't, make it now.
          if (!peerRef.current) makePeer(c).then((peer) => peer.offer()).catch(() => { setToast("Could not start the call"); hangUp(); });
        } else if (["ended", "missed", "declined", "cancelled"].includes(frame.call.status)) {
          endCallLocally(frame.call.status);
          // A paid call the server ended (the balance ran out) or the other
          // side hung up: what it came to, as the server counted it.
          const pc = frame.call.paid;
          if (frame.call.status === "ended" && pc && pc.perMinute && frame.call.seconds > 0) setToast(`${pc.short || (pc.maxSeconds && frame.call.seconds >= pc.maxSeconds) ? (c.direction === "out" ? "Your balance ran out · " : "Their balance ran out · ") : ""}${c.direction === "out" ? "Call cost" : "You earned"} ${hellooMoneyText(pc.total || hellooCallCost(Math.min(frame.call.seconds, pc.maxSeconds || frame.call.seconds), pc.perMinute), pc.currency)}`);
          if (frame.call.status === "declined" && c.direction === "out") setToast(`${c.person.name.split(" ")[0]} declined`);
          if (frame.call.status === "missed" && c.direction === "out") setToast("No answer");
        }
      }
      refreshCalls();
      return;
    }
    if (frame.type === "signal" && frame.callId) {
      const c = callRef.current;
      if (c && c.id === frame.callId) {
        // Their microphone or camera went off or on.
        if (frame.data && frame.data.media) {
          const md = frame.data.media;
          setCall((x) => (x && x.id === c.id ? Object.assign({}, x, { theirMuted: md.mic === false, theirCameraOff: md.cam === false }) : x));
          return;
        }
        // The callee asks for the offer again (it opened after it was sent,
        // or the line broke and it wants fresh network paths).
        if (frame.data && frame.data.resend) { if (peerRef.current && c.direction === "out") peerRef.current.offer(true).catch(() => {}); return; }
        // Ringing here: keep what the caller sent until Answer — no
        // microphone before then.
        if (c.direction === "in" && !peerRef.current) { earlySignals.current.push(frame.data); return; }
        (peerRef.current ? Promise.resolve(peerRef.current) : makePeer(c)).then((peer) => peer.handle(frame.data)).catch(() => {});
      }
      return;
    }
    if (frame.type === "media-gone") {
      if (frame.chatId && threadsRef.current[frame.chatId]) loadThread(frame.chatId);
      setPhotoView((cur) => cur); return;
    }
    if (frame.type === "media-opened" || frame.type === "media-saved") {
      if (frame.type === "media-saved") setToast(frame.kind === "video" ? "They saved your video" : "They saved your photo");
      if (frame.chatId && threadsRef.current[frame.chatId]) loadThread(frame.chatId);
      return;
    }
    if (frame.type === "ask-answer") {
      refreshCard(frame.to);
      if (frame.allowed) { setToast("Your request was accepted · message them free"); refreshChats(); }
      else if (frame.paid) setToast(`You can write to them by paying ${hellooMoneyText(frame.price, frame.currency)} a message`);
      return;
    }
    if (frame.type === "hidden") {
      setThreads((all) => (all[frame.chatId] ? Object.assign({}, all, { [frame.chatId]: Object.assign({}, all[frame.chatId], { messages: all[frame.chatId].messages.filter((x) => x.id !== frame.id) }) }) : all));
    }
  }, liveSend);

  // ── Sending ──────────────────────────────────────────────────────────
  const [drafts, setDrafts] = useStateH9({});

  const threadsRef = useRefH9(threads);
  threadsRef.current = threads;
  const sendMessage = useCallbackH9(async (chatId, body) => {
    const clientId = body.clientId || hellooClientId();
    const optimistic = Object.assign({ clientId, from: meId, at: new Date().toISOString(), chatId },
      body.kind === "voice" ? { kind: "voice", voice: { seconds: body.seconds } }
        : body.kind === "text" ? { kind: "text", text: body.text }
          : body.kind === "post" ? { kind: "post", post: body.preview || { id: body.postId } }
          : body.kind === "game" ? { kind: "game", game: Object.assign(body.game && body.game.type === "c4" ? { board: ".".repeat(42) } : body.game && body.game.type === "ttt" ? { board: "........." } : {}, body.game || {}) }
          : body.kind === "sticker" ? { kind: "sticker", sticker: Object.assign({ id: body.stickerId }, body.stickerId === "mine" && body.mine ? body.mine : {}) }
          : body.kind === "video" ? { kind: "video", text: body.text || "", video: { seconds: body.seconds, width: body.width, height: body.height }, view: { mode: body.view || "keep", save: Boolean(body.allowSave) }, fx: body.fx || "", localSrc: body.localSrc }
          : body.kind === "photo" ? { kind: "photo", text: body.text || "", photo: { width: body.width, height: body.height }, view: { mode: body.view || "keep", save: Boolean(body.allowSave) }, fx: body.fx || "", localSrc: body.localSrc }
            : { kind: body.kind },
      body.replyPreview ? { replyTo: body.replyPreview } : {});
    const wire = Object.assign({}, body);
    delete wire.localSrc;
    delete wire.replyPreview;
    delete wire.preview;
    if (body.kind !== "payment" && body.kind !== "order") {
      setThreads((all) => Object.assign({}, all, { [chatId]: Object.assign({ messages: [] }, all[chatId], { messages: mergeMessages((all[chatId] || { messages: [] }).messages, [optimistic]) }) }));
    }
    try {
      const r = await hellooApi.send(chatId, Object.assign({}, wire, { clientId }));
      // Writing to someone allows them (server side); keep the list in step.
      if (refreshMyReachRef.current) refreshMyReachRef.current();
      setThreads((all) => Object.assign({}, all, { [chatId]: Object.assign({ messages: [] }, all[chatId], { messages: mergeMessages((all[chatId] || { messages: [] }).messages, [r.message]) }) }));
      refreshChats();
      return r.message;
    } catch (err) {
      // No connection: words and stickers wait on the phone and go by
      // themselves when it is back (the outbox), instead of "not sent".
      if (HELLOO_OUTBOX_KINDS[body.kind] && (gloobalApiIsUnreachable(err) || !hellooOnline())) {
        const item = { chatId, body: Object.assign({}, wire, { clientId }), optimistic };
        outboxRef.current = outboxRef.current.filter((x) => x.body.clientId !== clientId).concat([item]);
        hellooKeepSet(hellooKeepKey("outbox"), outboxRef.current);
        setThreads((all) => {
          const t = all[chatId];
          if (!t) return all;
          return Object.assign({}, all, { [chatId]: Object.assign({}, t, { messages: t.messages.map((m) => (m.clientId === clientId && !m.id ? Object.assign({}, m, { queued: true, failed: false }) : m)) }) });
        });
        setToast(hellooOnline() ? "Not sent yet · it goes by itself when the server answers" : "No internet · it sends by itself when you're back online");
        return null;
      }
      setThreads((all) => {
        const t = all[chatId];
        if (!t) return all;
        return Object.assign({}, all, { [chatId]: Object.assign({}, t, { messages: t.messages.map((m) => (m.clientId === clientId && !m.id ? Object.assign({}, m, { failed: true, retryBody: Object.assign({}, body, { clientId }) }) : m)) }) });
      });
      if (body.kind === "payment" || body.kind === "order") throw err;
      if (err && err.body && (err.body.code === "reach_payment_required" || err.body.code === "reach_closed")) {
        const t = threadsRef.current[chatId];
        const who = t && t.chat && t.chat.person && t.chat.person.accountId;
        if (who) refreshCard(who);
      }
      // Not verified to host photos, clips or voice notes (GLOOBAL
      // lib/verifiedId.js): not a retry — the bubble goes and says why.
      if (err && err.body && (err.body.code === "blocked_by_them" || err.body.code === "you_blocked" || err.body.code === "reach_payment_required" || err.body.code === "reach_closed" || err.body.code === "verify_id")) {
        // Not a network problem: take the bubble away and say why.
        setThreads((all) => (all[chatId] ? Object.assign({}, all, { [chatId]: Object.assign({}, all[chatId], { messages: all[chatId].messages.filter((m) => m.clientId !== clientId || m.id) }) }) : all));
      }
      setToast(gloobalApiIsUnreachable(err) ? "Not sent yet · the server is waking up" : err.message);
      return null;
    }
  }, [user, refreshChats]);

  // ── Deliver: free, or pay their price first ─────────────────────────
  const personOf = (chatId) => {
    const t = threadsRef.current[chatId];
    const chat = (t && t.chat) || (chatRows || []).find((c) => c.id === chatId);
    return chat ? hellooPersonFrom(chat.person, photos) : null;
  };
  const payAndSend = async (gate, pinGiven) => {
    const pinValue = pinGiven || null;
    if (!pinValue) { setReachPin(gate); return; }
    setReachPin(null);
    setPriceGate((g) => (g ? Object.assign({}, g, { busy: true }) : g));
    try {
      const result = await GloobalApi.sendTransaction({
        senderSymbolId: user.symbolId,
        receiverSymbolId: gate.person.gloobalId,
        amountBasis: "destination",
        destinationAmount: gate.rule.price,
        amount: gate.rule.price,
        note: "Helloo message",
        pin: pinValue,
        payMethod: "helloo-reach",
        idempotencyKey: `helloo-reach-${hellooClientId()}`
      });
      agreedRef.current.add(gate.person.accountId);
      setPriceGate(null);
      const reachRef = result && result.transaction && result.transaction.referenceId;
      await sendMessage(gate.chatId, Object.assign({}, gate.body, { reachRef }));
    } catch (err) {
      setPriceGate((g) => (g ? Object.assign({}, g, { busy: false }) : g));
      setToast(gloobalApiIsUnreachable(err) ? "The GLOOBAL server is waking up. Try again." : err.message);
    }
  };
  const deliver = (chatId, body) => {
    const person = personOf(chatId);
    const card = person && reachCards[person.accountId];
    const rule = card && card.rule;
    if (!person || !rule || rule.free) return sendMessage(chatId, body);
    if (rule.closed) { setAskText(""); setSheet("ask"); return null; }
    const gate = { chatId, body, person, rule };
    if (!agreedRef.current.has(person.accountId)) {
      setPriceGate(gate);
      GloobalApi.getProfile(user.symbolId).then((u) => setPriceGate((g) => (g && g.chatId === chatId ? Object.assign({}, g, { balance: Number(u.balance) }) : g))).catch(() => {});
      return null;
    }
    return payAndSend(gate);
  };
  const giveBackNow = async (person, chatId, earned, percent, pinValue) => {
    setGiveBackPin(null);
    const amount = Math.round(earned * percent) / 100;
    if (!(amount > 0)) return;
    setGiveBack((g) => Object.assign({}, g, { busy: true }));
    try {
      const result = await GloobalApi.sendTransaction({
        senderSymbolId: user.symbolId,
        receiverSymbolId: person.gloobalId,
        amountBasis: "source",
        sourceAmount: amount,
        amount,
        note: "Helloo give back",
        pin: pinValue,
        payMethod: "helloo-giveback",
        idempotencyKey: `helloo-gb-${hellooClientId()}`
      });
      const referenceId = result && result.transaction && result.transaction.referenceId;
      if (referenceId) { try { await sendMessage(chatId, { kind: "payment", referenceId, percent }); } catch (e) { /* the money moved */ } }
      setGiveBack({ percent: 50, busy: false });
      setSheet(null);
      setToast(`Gave back ${hellooMoneyText(amount, me.currency)}`);
    } catch (err) {
      setGiveBack((g) => Object.assign({}, g, { busy: false }));
      setToast(gloobalApiIsUnreachable(err) ? "The GLOOBAL server is waking up. Try again." : err.message);
    }
  };
  const answerAsk = async (ask, action, price) => {
    try {
      const r = await hellooApi.answerAsk(ask.id, action, price);
      setAsks((list) => list.filter((a) => a.id !== ask.id));
      refreshMyReach();
      if (action === "allow" && r.chatId) { setScreen(null); refreshChats(); openChat(r.chatId); }
      else if (action === "paid") setToast(`${(ask.person && ask.person.name ? ask.person.name.split(" ")[0] : "They")} can write by paying ${hellooMoneyText(r.price, r.currency)} a message`);
      else setToast("Declined");
    } catch (err) { setToast(err.message); }
  };
  const saveReach = (prices) => {
    setMyReach((r) => Object.assign({}, r, prices));
    clearTimeout(reachSaveTimer.current);
    reachSaveTimer.current = setTimeout(() => {
      hellooApi.saveReach(Object.assign({ people: prices.people, business: prices.business }, prices.calls ? { calls: prices.calls } : {})).then(() => refreshMyReach()).catch((err) => setToast(err.message));
    }, 500);
  };

  // The outbox, in order: sent ones leave it; no connection stops and waits;
  // a refusal (blocked, needs paying) turns the bubble to "not sent".
  const flushing = useRefH9(false);
  flushRef.current = async () => {
    if (flushing.current || !outboxRef.current.length || !hellooOnline() || !gloobalAuthToken()) return;
    flushing.current = true;
    let sent = 0;
    try {
      while (outboxRef.current.length) {
        const item = outboxRef.current[0];
        try {
          const r = await hellooApi.send(item.chatId, item.body);
          outboxRef.current = outboxRef.current.filter((x) => x !== item);
          hellooKeepSet(hellooKeepKey("outbox"), outboxRef.current);
          sent += 1;
          if (r && r.message) setThreads((all) => (all[item.chatId] ? Object.assign({}, all, { [item.chatId]: Object.assign({}, all[item.chatId], { messages: mergeMessages(all[item.chatId].messages, [Object.assign({}, r.message, { queued: false })]) }) }) : all));
        } catch (err) {
          if (gloobalApiIsUnreachable(err)) break;
          outboxRef.current = outboxRef.current.filter((x) => x !== item);
          hellooKeepSet(hellooKeepKey("outbox"), outboxRef.current);
          setThreads((all) => (all[item.chatId] ? Object.assign({}, all, { [item.chatId]: Object.assign({}, all[item.chatId], { messages: all[item.chatId].messages.map((m) => (m.clientId === item.body.clientId && !m.id ? Object.assign({}, m, { queued: false, failed: true, retryBody: item.body }) : m)) }) }) : all));
          setToast((err && err.message) || "A message waiting to go was not sent.");
        }
      }
    } finally {
      flushing.current = false;
    }
    if (sent) { setToast(sent === 1 ? "Sent the message you wrote offline" : `Sent ${sent} messages you wrote offline`); refreshChats(); }
  };

  const retryFailed = (chatId) => {
    const t = threads[chatId];
    if (!t) return;
    t.messages.filter((m) => m.failed && m.retryBody).forEach((m) => sendMessage(chatId, m.retryBody));
  };

  // ── Voice ────────────────────────────────────────────────────────────
  const [recording, setRecording] = useStateH9(null);
  const recorderRef = useRefH9(null);
  const stopAndSend = async () => {
    const rec = recorderRef.current;
    recorderRef.current = null;
    setRecording(null);
    if (!rec) return;
    const result = await rec.stop();
    if (result && openIdRef.current) deliver(openIdRef.current, { kind: "voice", audio: result.audio, mime: result.mime, seconds: Math.round(result.seconds * 10) / 10 });
  };
  const startRecording = async () => {
    const rec = hellooVoiceRecorder((s) => setRecording({ seconds: s }), () => stopAndSend());
    try {
      await rec.start();
      recorderRef.current = rec;
      setRecording({ seconds: 0 });
    } catch (err) {
      setToast(err && err.name === "NotAllowedError" ? "Allow the microphone to send voice notes" : (err && err.message) || "Could not start recording");
    }
  };
  const cancelRecording = () => {
    if (recorderRef.current) recorderRef.current.cancel();
    recorderRef.current = null;
    setRecording(null);
  };

  const [voicePlay, setVoicePlay] = useStateH9({ id: null, progress: 0 });
  const audioRef = useRefH9(null);
  const voiceUrls = useRefH9({});
  const playVoice = async (messageId) => {
    if (!audioRef.current) {
      audioRef.current = new Audio();
      audioRef.current.ontimeupdate = () => { const a = audioRef.current; if (a && a.duration) setVoicePlay((v) => Object.assign({}, v, { progress: a.currentTime / a.duration })); };
      audioRef.current.onended = () => setVoicePlay({ id: null, progress: 0 });
    }
    const a = audioRef.current;
    if (voicePlay.id === messageId && !a.paused) { a.pause(); setVoicePlay({ id: null, progress: 0 }); return; }
    try {
      if (!voiceUrls.current[messageId]) {
        const r = await hellooApi.voice(messageId);
        const bytes = hellooB64ToBytes(r.audio);
        voiceUrls.current[messageId] = URL.createObjectURL(new Blob([bytes], { type: r.mime }));
      }
      a.src = voiceUrls.current[messageId];
      setVoicePlay({ id: messageId, progress: 0 });
      await a.play();
    } catch (err) {
      setVoicePlay({ id: null, progress: 0 });
      setToast("Could not play that voice note");
    }
  };

  // ── Photos ───────────────────────────────────────────────────────────
  const loadMedia = useCallbackH9((messageId) => {
    if (!messageId || mediaAsked.current.has(messageId)) return;
    mediaAsked.current.add(messageId);
    hellooApi.media(messageId)
      .then((r) => { const url = URL.createObjectURL(new Blob([hellooB64ToBytes(r.audio)], { type: r.mime })); setMediaUrls((all) => Object.assign({}, all, { [messageId]: url })); })
      .catch(() => mediaAsked.current.delete(messageId));
  }, []);
  // Open a clip or a see-once photo: asked for now, shown, and (see once)
  // forgotten when closed.
  const openSnap = (m, meta, src) => {
    if (src && !meta.once) { setPhotoMeta(meta); setPhotoView(src); return; }
    if (!m.id || snapBusy) return;
    setSnapBusy(m.id);
    hellooApi.media(m.id).then((r) => {
      const url = URL.createObjectURL(new Blob([hellooB64ToBytes(r.audio)], { type: r.mime }));
      if (!meta.once) setMediaUrls((all) => Object.assign({}, all, { [m.id]: url }));
      setPhotoMeta(meta); setPhotoView(url);
    }).catch((err) => setToast(err && err.body && err.body.code === "gone" ? "That is gone now" : "Couldn't open that")).then(() => setSnapBusy(null));
  };
  const closePhoto = () => {
    const meta = photoMeta;
    if (meta && meta.once && photoView) { try { URL.revokeObjectURL(photoView); } catch (e) { /* fine */ } if (openIdRef.current) loadThread(openIdRef.current); }
    setPhotoView(null); setPhotoMeta(null);
  };
  const savePhoto = () => {
    const meta = photoMeta || { kind: "photo", fx: "" };
    hellooSaveMedia(photoView, meta.kind, meta.fx);
    if (meta.id && !meta.mine) hellooApi.saved(meta.id).catch(() => {});
    setToast(meta.mine ? "Saved" : "Saved · they are told you saved it");
  };
  const sendSnap = async (shot) => {
    const chatId = openIdRef.current;
    if (!chatId) return;
    if (shot.kind === "video") {
      if (shot.blob.size > 8 * 1024 * 1024) throw new Error("That clip is over 8 MB. Try a shorter one.");
      const b64 = await hellooBlobToB64(shot.blob);
      setSnapCam(false);
      deliver(chatId, { allowSave: Boolean(shot.allowSave), kind: "video", video: b64, mime: String(shot.blob.type || "video/mp4").split(";")[0], seconds: Math.max(1, Math.min(30, shot.seconds)), width: shot.width, height: shot.height, text: shot.caption, view: shot.view, fx: shot.fx, localSrc: shot.url });
      return;
    }
    const small = await hellooCompressPhoto(shot.blob);
    setSnapCam(false);
    deliver(chatId, { allowSave: Boolean(shot.allowSave), kind: "photo", image: small.image, mime: small.mime, width: small.width, height: small.height, text: shot.caption, view: shot.view, fx: shot.fx, localSrc: small.preview });
  };
  const pickPhoto = async (file) => {
    if (!file || !openIdRef.current) return;
    setSheet(null);
    try {
      const shot = await hellooCompressPhoto(file);
      const caption = (drafts[openIdRef.current] || "").trim();
      if (caption) setDrafts((d) => Object.assign({}, d, { [openIdRef.current]: "" }));
      const reply = replyTo && replyTo.chatId === openIdRef.current ? replyTo : null;
      setReplyTo(null);
      deliver(openIdRef.current, { kind: "photo", image: shot.image, mime: shot.mime, width: shot.width, height: shot.height, text: caption, localSrc: shot.preview, replyToId: reply ? reply.id : undefined, replyPreview: reply ? { id: reply.id, from: reply.fromAccount, preview: reply.preview } : undefined });
    } catch (err) {
      setToast(err.message || "Could not send that photo");
    }
  };

  // ── Chat settings ────────────────────────────────────────────────────
  const setPrefs = async (chatId, prefs) => {
    setChatRows((rowsNow) => (rowsNow || []).map((c) => (c.id === chatId ? Object.assign({}, c, prefs) : c)));
    setThreads((all) => (all[chatId] && all[chatId].chat ? Object.assign({}, all, { [chatId]: Object.assign({}, all[chatId], { chat: Object.assign({}, all[chatId].chat, prefs) }) }) : all));
    try { await hellooApi.prefs(chatId, prefs); refreshChats(); } catch (err) { setToast(err.message); refreshChats(); }
  };
  const primaryFace = (faces || []).find((f) => f.kind === "shop" && f.primary) || null;
  const moveSide = async (chatId, side) => {
    try {
      await hellooApi.prefs(chatId, { side });
      setOpenId(null); setScreen(null);
      setToast(side === "self" ? "Moved to Personal · they now see your own name" : `Moved to ${primaryFace ? primaryFace.name : "your shop"} · they now see the shop's name`);
      refreshChats(); refreshFaces();
    } catch (err) { setToast(err.message); }
  };
  const clearChat = async (chatId, leave) => {
    try {
      await hellooApi.clear(chatId);
      setThreads((all) => (all[chatId] ? Object.assign({}, all, { [chatId]: Object.assign({}, all[chatId], { messages: [], more: false }) }) : all));
      if (leave) setOpenId(null);
      refreshChats();
      setToast(leave ? "Chat deleted" : "Chat cleared");
    } catch (err) { setToast(err.message); }
  };
  const setBlock = async (person, on) => {
    try {
      await hellooApi.block(person.accountId, on);
      await refreshBlocked();
      setToast(on ? `${person.name.split(" ")[0]} is blocked` : `${person.name.split(" ")[0]} is unblocked`);
    } catch (err) { setToast(err.message); }
  };
  const deleteMessage = async (chatId, m, everyone) => {
    setHeld(null);
    try {
      const r = await hellooApi.remove(m.id, everyone);
      setThreads((all) => {
        const t = all[chatId];
        if (!t) return all;
        const messages = everyone ? t.messages.map((x) => (x.id === m.id ? r.message : x)) : t.messages.filter((x) => x.id !== m.id);
        return Object.assign({}, all, { [chatId]: Object.assign({}, t, { messages }) });
      });
      refreshChats();
    } catch (err) { setToast(err.message); }
  };
  const onDraftChange = (chatId, v) => {
    setDrafts((d) => Object.assign({}, d, { [chatId]: v }));
    const now = Date.now();
    if (v && liveSend.current && now - typingSentAt.current > 2500) {
      typingSentAt.current = now;
      liveSend.current({ type: "typing", chatId });
    }
  };

  // ── Pay ──────────────────────────────────────────────────────────────
  const [pay, setPay] = useStateH9({ amount: "", note: "", busy: false, error: "" });
  // ── Order from the shop's GLOOBAL Bazaar price list ────────────────────
  // The menu is the shop's own list, read when the sheet opens. One PIN
  // pays for the basket (the shop gets exactly the total, in its money);
  // the order then goes into the chat. If the money moved and the order
  // did not arrive, the sheet keeps the payment and offers to place it
  // again, never to pay twice.
  const MENU_EMPTY = { items: null, basket: {}, note: "", busy: false, error: "", loadError: "", paidRef: "", clientId: "" };
  const [menu, setMenu] = useStateH9(MENU_EMPTY);
  const [orderPinOpen, setOrderPinOpen] = useStateH9(false);
  const [orderBusy, setOrderBusy] = useStateH9("");

  // ── HOW A HELLOO PAYMENT IS PAID (9 Dec 2026, the founder) ────────────
  //
  // Helloo used to pay every time from the GLOOBAL Bank balance and record
  // the method as "helloo", from the personal side, to the other person's
  // personal side, without asking for location. It now pays the way
  // GLOOBAL's Send does:
  //   - the same ways to pay: GLOOBAL Bank, My Essentials, PayLater, each
  //     saying whether it covers this payment;
  //   - the receipt names the real method, "… · via Helloo" (the server
  //     adds that from via: "helloo");
  //   - from the side you are on (your shop is your Creator side) to the
  //     side of them this chat is with; the receipt names both;
  //   - location on before paying, with the same note and button GLOOBAL
  //     shows, and checked again when Pay is pressed.
  const [payWith, setPayWith] = useStateH9("Gloobal Bank");
  const [payFunds, setPayFunds] = useStateH9({ paylater: null, essentials: null, essentialsOn: false, bankOpen: false });
  const paySheetOpen = sheet === "pay" || sheet === "shopmenu";
  const payLoc = usePaymentLocationStatus(paySheetOpen);
  useEffectH9(() => {
    if (!paySheetOpen) return undefined;
    let alive = true;
    setPayWith("Gloobal Bank");
    Promise.all([
      Promise.resolve(GloobalApi.getPaylaterDaily && GloobalApi.getPaylaterDaily()).catch(() => null),
      Promise.resolve(GloobalApi.getEssentials && GloobalApi.getEssentials()).catch(() => null)
    ]).then(([pl, es]) => {
      if (!alive) return;
      setPayFunds({
        paylater: pl && Number.isFinite(Number(pl.available)) ? Number(pl.available) : null,
        essentials: es && es.available && es.bankOpen ? Number(es.leftToday) || 0 : null,
        essentialsOn: Boolean(es && es.available),
        bankOpen: Boolean(es && es.bankOpen)
      });
    });
    return () => { alive = false; };
  }, [paySheetOpen]);
  const hellooPayMethods = (amount, sameCurrency = true) => {
    const n = Number(amount) || 0;
    // (10 Dec) The same four as GLOOBAL's Send, in its order and words.
    const covers = (left, today) => (left + 0.005 >= n ? (today ? "Covers all of this today" : "Covers all of this") : "Covers part — the rest from GLOOBAL Bank");
    const es = payFunds.essentials;
    const pl = payFunds.paylater;
    return [
      { key: "gbank", label: "Gloobal Bank", name: "GLOOBAL Bank", note: "" },
      { key: "gessentials", label: "Gloobal Essentials", name: "My Essentials", note: !sameCurrency ? "Only in your own money" : !payFunds.essentialsOn ? "Not here yet" : !payFunds.bankOpen ? "Open GLOOBAL Bank first" : !(es > 0) ? "Nothing left today" : covers(es, true), disabled: !sameCurrency || !(es > 0) },
      { key: "gpaylater", label: "Gloobal PayLater", name: "GLOOBAL PayLater", note: pl === null ? "" : !(pl > 0) ? "Nothing to use right now" : covers(pl), disabled: pl !== null && !(pl > 0) },
      { key: "local", label: "Local Banks", name: "Local Banks", note: "" }
    ];
  };
  const payMethodName = (label) => ({ "Gloobal Bank": "GLOOBAL Bank", "Gloobal Essentials": "My Essentials", "Gloobal PayLater": "PayLater", "Local Banks": "Local Banks" }[label] || "GLOOBAL Bank");
  // From: the shop face that is this account's own creator name pays from
  // its Creator side. A further shop is an account of its own, which only
  // its owner's sign-in reaches here, so the money is the owner's personal.
  const payFromCreator = Boolean(activeFace && activeFace.kind === "shop" && activeFace.primary);
  // Location first, as GLOOBAL's Send asks for it: the gate is the authority.
  const hellooLocationOk = async () => {
    try {
      const gate = typeof ensurePaymentLocation === "function" ? await ensurePaymentLocation() : { ok: true };
      return Boolean(gate && gate.ok);
    } catch (e) { return false; }
  };
  const HELLOO_LOCATION_NEEDED = "Turn on location to pay. We check which country you pay from.";
  // Essentials tops the GLOOBAL Bank balance up first, exactly as on Send;
  // the payment then names the draw so the server records what it carried.
  const hellooFundPayment = async (method, amountInMine) => {
    if (method !== "Gloobal Essentials") return { payMethod: method };
    const key = `helloo-draw-${hellooClientId()}`;
    const drawn = await GloobalApi.drawEssentials(Math.round((Number(amountInMine) || 0) * 100) / 100, key);
    const applied = Number(drawn && drawn.applied) || 0;
    if (applied > 0) { setToast(`${hellooMoneyText(applied, me.currency)} from your Essentials`); return { payMethod: method, essentialsDrawKey: key }; }
    setToast(drawn && drawn.code === "bank_closed" ? "Open GLOOBAL Bank to use Essentials · paying from your bank" : "Nothing left in your Essentials today · paying from your bank");
    return { payMethod: "Gloobal Bank" };
  };
  const payFunding = (person, amount, sameCurrency) => <HellooPayFunding methods={hellooPayMethods(amount, sameCurrency)} value={payWith} onPick={setPayWith} location={payLoc} />;
  const payBlocked = typeof payLocationNeedsAction === "function" && payLocationNeedsAction(payLoc.state);
  // The basic facts of a business's shop, for its profile: { kind, where,
  // open, count, rating }, keyed by GLOOBAL ID. Read once per profile
  // visit; a part that cannot be read is simply left out.
  // ── A payment's receipt is GLOOBAL's own ─────────────────────────────
  // Helloo draws no receipt of its own: the card in a chat opens the same
  // ReceiptModal GLOOBAL opens from its history, built the same way
  // (mapServerTransaction → receiptForRow), from this account's own
  // history. A payment not in it opens in GLOOBAL instead.
  const [gReceipt, setGReceipt] = useStateH9(null);
  // This account's GLOOBAL history, read and shaped exactly as GLOOBAL
  // reads it (mapServerTransaction). Used by the receipt and by a chat's
  // Payment history.
  const loadGloobalHistory = () => {
    const sid = user && user.symbolId;
    if (!sid || typeof mapServerTransaction !== "function") return Promise.reject(new Error("no history"));
    return GloobalApi.getTransactionSummary(sid, "all").then((r) => {
      const rows = (r && Array.isArray(r.transactions) ? r.transactions : []).map((row) => mapServerTransaction(row, sid));
      return { rows, sent: rows.filter((t) => t.direction !== "received"), got: rows.filter((t) => t.direction === "received") };
    });
  };
  const buildGloobalReceipt = (found, h) => {
    if (!found || typeof receiptForRow !== "function") return null;
    const country = typeof ALL_COUNTRIES !== "undefined" ? ALL_COUNTRIES.find((c) => c.iso === user.countryIso) : null;
    const cur = user.currency || "INR";
    return receiptForRow(found, found.direction === "received" ? "received" : "sent", {
      dialCountry: country || null,
      ccy: (typeof CURRENCY_SYMBOL === "object" && CURRENCY_SYMBOL[cur]) || cur,
      sendHistory: h.sent,
      receiveHistory: h.got,
      viewer: typeof receiptViewer === "function" ? receiptViewer({ name: user.fullName, symbolId: user.symbolId, countryName: country && country.name, countryFlag: country && country.flag }) : null
    });
  };
  const openGloobalReceipt = (referenceId) => {
    if (!referenceId || !user || !user.symbolId) return;
    const outside = () => { try { window.open(`${GLOOBAL_API_BASE}/t/${encodeURIComponent(referenceId)}`, "_blank", "noopener"); } catch (e) { /* blocked */ } };
    if (typeof ReceiptModal !== "function" || typeof receiptForRow !== "function" || typeof mapServerTransaction !== "function") { outside(); return; }
    setToast("Opening receipt…");
    loadGloobalHistory().then((h) => {
      const built = buildGloobalReceipt(h.rows.find((t) => t.txnId === referenceId), h);
      setToast("");
      if (built) setGReceipt(built); else outside();
    }).catch(() => { setToast(""); outside(); });
  };
  // Payment history with one person: every GLOOBAL payment between you two,
  // in GLOOBAL's own history rows; a row opens GLOOBAL's receipt.
  const [payHist, setPayHist] = useStateH9(null);
  const openPayHistory = (person) => {
    if (!person || !person.gloobalId) return;
    setPayHist({ person, rows: null, h: null, error: "" });
    setSheet("pay-history");
    loadGloobalHistory().then((h) => {
      const rows = h.rows.filter((t) => t.id === person.gloobalId);
      setPayHist((v) => (v && v.person === person ? Object.assign({}, v, { rows, h }) : v));
    }).catch(() => setPayHist((v) => (v ? Object.assign({}, v, { rows: [], error: "Couldn't load your GLOOBAL history. Try again." }) : v)));
  };
  // GLOOBAL's receipt says "Pay again" with a window event (its own app
  // listens for it). Here it opens the chat with that person and its Pay.
  const payAgainRef = useRefH9(null);
  payAgainRef.current = (d) => {
    if (!d || !d.gloobalId) return;
    Promise.resolve(openChatWith(d.gloobalId)).then(() => { setPay({ amount: "", note: "", busy: false, error: "" }); setSheet("pay"); }).catch(() => {});
  };
  useEffectH9(() => {
    const on = (e) => payAgainRef.current && payAgainRef.current(e.detail);
    window.addEventListener("gloobal:payAgain", on);
    return () => window.removeEventListener("gloobal:payAgain", on);
  }, []);
  const [shopCards, setShopCards] = useStateH9({});
  const loadShopCard = (person) => {
    if (!person || !person.handle || !person.gloobalId) return;
    Promise.all([
      GloobalApi.getCreatorProfile(person.gloobalId).catch(() => null),
      GloobalApi.getCreatorItems(person.gloobalId).catch(() => null),
      GloobalApi.getCreatorReviews(person.gloobalId).catch(() => null)
    ]).then(([c, items, rv]) => {
      const creator = c || {};
      const cat = typeof bazaarCategoryInfo === "function" && creator.category ? ((bazaarCategoryInfo(creator.category) || {}).label || "") : "";
      const sub = typeof bazaarSubcategoryLabel === "function" && creator.subcategory ? bazaarSubcategoryLabel(creator.category, creator.subcategory) : "";
      const parts = creator.addressPublic && creator.addressParts ? creator.addressParts : null;
      const hours = typeof openHoursLabel === "function" && creator.hours ? openHoursLabel(creator.hours, new Date()) : null;
      const n = Array.isArray(items) ? items.length : 0;
      const reviews = creator.reviews || null;
      setShopCards((all) => Object.assign({}, all, { [person.gloobalId]: {
        kind: [cat, sub].filter(Boolean).join(" · "),
        where: parts ? [parts.area, parts.city].filter(Boolean).join(", ") : "",
        open: hours && hours.text ? hours.text : "",
        count: n ? `${n} ${n === 1 ? "thing" : "things"}` : "",
        // What it sells, for the profile's list: name, price, photo.
        items: Array.isArray(items) ? items.slice(0, 12).map((it) => ({ id: it.id || it._id, title: it.title || "", photo: it.photo || (Array.isArray(it.photos) && it.photos[0]) || "", currency: it.currency || "", priceText: it.price != null ? hellooMoneyText(it.price, it.currency) : "" })) : [],
        rating: reviews && reviews.count ? `${Number(reviews.average).toFixed(1)} · ${reviews.count} ${reviews.count === 1 ? "review" : "reviews"}` : "",
        // Its feedback: the summary with the star split, the newest ones
        // (never with a name), your own, and whether you may write one.
        reviews: rv && rv.summary ? { summary: rv.summary, reviews: Array.isArray(rv.reviews) ? rv.reviews : [], mine: rv.mine || null, canReview: Boolean(rv.canReview), isOwner: Boolean(rv.isOwner), reason: rv.reason || "" } : { summary: { count: 0, average: 0, byStars: {} }, reviews: [], mine: null, canReview: false, isOwner: false, reason: "" }
      } }));
    });
  };
  // Opening a person's profile reads the media the two of you share.
  useEffectH9(() => {
    if (screen !== "contact" || !openId) { setProfileMedia(null); return undefined; }
    let gone = false;
    setMediaFilter("all");
    setProfileMedia({ chatId: openId, loading: true, list: [], counts: {} });
    hellooApi.chatMedia(openId).then((r) => { if (!gone) setProfileMedia({ chatId: openId, loading: false, list: (r.media || []).filter((m) => m.kind !== "deleted"), counts: r.counts || {} }); }).catch(() => { if (!gone) setProfileMedia({ chatId: openId, loading: false, list: [], counts: {} }); });
    return () => { gone = true; };
  }, [screen, openId]);
  // Opening a business's profile reads its shop.
  useEffectH9(() => {
    if (screen !== "contact" || !openId) return;
    const row = (chatRows || []).find((c) => c.id === openId);
    if (row && row.person && row.person.handle) loadShopCard({ handle: row.person.handle, gloobalId: row.person.gloobalId });
  }, [screen, openId]);
  const openMenu = (person, pickId) => {
    setMenu(pickId ? Object.assign({}, MENU_EMPTY, { basket: { [pickId]: 1 } }) : MENU_EMPTY);
    setSheet("shopmenu");
    GloobalApi.getCreatorItems(person.gloobalId)
      .then((list) => setMenu((m) => Object.assign({}, m, { items: (Array.isArray(list) ? list : []).map((it) => ({ id: it.id, name: it.title, price: Number(it.price) || 0, currency: it.currency, priceText: hellooMoneyText(it.price, it.currency), note: it.note || "", soldOut: Boolean(it.soldOut), special: Boolean(it.special), photo: it.photo || "" })) })))
      .catch(() => setMenu((m) => Object.assign({}, m, { loadError: "Couldn't load the menu. Close this and try again." })));
  };
  const menuLines = (menu.items || []).filter((it) => menu.basket[it.id] > 0).map((it) => ({ it, qty: menu.basket[it.id] }));
  const menuTotal = Math.round(menuLines.reduce((t, l) => t + l.it.price * l.qty, 0) * 100) / 100;
  const menuCurrency = menuLines.length ? menuLines[0].it.currency : (me && me.currency);
  const menuBump = (it, by) => setMenu((m) => { const n = Math.max(0, Math.min(50, (m.basket[it.id] || 0) + by)); const basket = Object.assign({}, m.basket, { [it.id]: n }); if (!n) delete basket[it.id]; return Object.assign({}, m, { basket, error: "" }); });
  const placeOrder = async (chatId, referenceId, clientId) => {
    await sendMessage(chatId, { kind: "order", clientId, referenceId, order: { items: menuLines.map((l) => ({ id: l.it.id, qty: l.qty })), note: menu.note.trim() } });
    hellooPendingOrderDrop(clientId);
    setMenu(MENU_EMPTY);
    setSheet(null);
    setToast("Order placed · the shop will answer here");
  };
  const orderNow = async (person, chatId, pinValue) => {
    setOrderPinOpen(false);
    setMenu((m) => Object.assign({}, m, { busy: true, error: "" }));
    const clientId = menu.clientId || hellooClientId();
    let referenceId = menu.paidRef;
    try {
      if (!referenceId) {
        const count = menuLines.reduce((t, l) => t + l.qty, 0);
        if (!(await hellooLocationOk())) throw new Error(HELLOO_LOCATION_NEEDED);
        const funded = await hellooFundPayment(menuCurrency === me.currency ? payWith : (payWith === "Gloobal Essentials" ? "Gloobal Bank" : payWith), menuTotal);
        const result = await GloobalApi.sendTransaction({
          senderSymbolId: user.symbolId,
          receiverSymbolId: person.gloobalId,
          // What the SHOP is to receive, in its own money: the order's total.
          amountBasis: "destination",
          destinationAmount: menuTotal,
          amount: menuTotal,
          note: `Order · ${count} ${count === 1 ? "thing" : "things"}`,
          pin: pinValue,
          payMethod: funded.payMethod,
          essentialsDrawKey: funded.essentialsDrawKey,
          via: "helloo",
          fromCreator: payFromCreator,
          toCreator: true,
          idempotencyKey: `helloo-order-${clientId}`
        });
        referenceId = result && result.transaction && result.transaction.referenceId;
        if (!referenceId) throw new Error("The payment did not go through. Nothing was taken.");
        setMenu((m) => Object.assign({}, m, { paidRef: referenceId, clientId }));
        // Kept on the phone until the order is placed (hellooPendingOrderAdd).
        hellooPendingOrderAdd({ account: user.symbolId, as: hellooFaceNow.as || "", chatId, clientId, referenceId, items: menuLines.map((l) => ({ id: l.it.id, qty: l.qty })), note: menu.note.trim(), at: Date.now() });
      }
    } catch (err) {
      setMenu((m) => Object.assign({}, m, { busy: false, error: gloobalApiIsUnreachable(err) ? "The GLOOBAL server is waking up. Nothing was taken; try again in a moment." : err.message }));
      return;
    }
    try {
      await placeOrder(chatId, referenceId, clientId);
    } catch (err) {
      setMenu((m) => Object.assign({}, m, { busy: false, paidRef: referenceId, clientId, error: `You paid, but the order did not reach the chat${err && err.message ? ` (${err.message})` : ""}. Tap the button to place it; you will not be charged again.` }));
    }
  };
  // An order paid for when Helloo last ran but never placed: place it now,
  // once, when the chats have loaded. Too old, or the prices changed, and
  // the person is told plainly what to do; the money is never left unsaid.
  const pendingTried = useRefH9(false);
  useEffectH9(() => {
    if (!signedIn || !user || !chatRows || pendingTried.current) return;
    pendingTried.current = true;
    const mine = hellooPendingOrdersLoad().filter((p) => p.account === user.symbolId);
    if (!mine.length) return;
    (async () => {
      for (const p of mine) {
        if (Date.now() - Number(p.at || 0) > HELLOO_PENDING_ORDER_MS) {
          hellooPendingOrderDrop(p.clientId);
          setToast("An order you paid for could not be placed in time. Ask the shop to send the money back from the chat.");
          continue;
        }
        try {
          await hellooPendingOrderSend(p);
          hellooPendingOrderDrop(p.clientId);
          refreshChats();
          setToast("Your paid order has now reached the shop");
        } catch (err) {
          if (gloobalApiIsUnreachable(err)) continue; // kept; tried again next time
          hellooPendingOrderDrop(p.clientId);
          setToast(`Your paid order could not be placed${err && err.message ? `: ${err.message}` : ""}. Ask the shop to send the money back from the chat.`);
        }
      }
    })();
  }, [signedIn, user && user.symbolId, chatRows ? 1 : 0]);
  const putMessage = (msg) => setThreads((all) => (msg && all[msg.chatId] ? Object.assign({}, all, { [msg.chatId]: Object.assign({}, all[msg.chatId], { messages: all[msg.chatId].messages.map((x) => (x.id === msg.id ? Object.assign({}, x, msg) : x)) }) }) : all));
  // One move in a chat game ({ cell }, { col } or Ludo's { action, token }).
  // The server checks it; on "the board changed" it sends the board as it is
  // now, and that is what is shown.
  const moveGame = async (m, body) => {
    if (!m || !m.id || gameBusy) return;
    setGameBusy(true); setGameErr("");
    try {
      const r = await hellooApi.gameMove(m.id, body, (m.game && m.game.version) || 0);
      if (r && r.message) putMessage(r.message);
      if (r && r.mine) setGameMine((all) => Object.assign({}, all, { [m.id]: r.mine }));
    } catch (err) {
      const b = err && err.body;
      if (b && b.game) putMessage({ id: m.id, chatId: m.chatId || openIdRef.current, game: b.game });
      if (b && b.mine) setGameMine((all) => Object.assign({}, all, { [m.id]: b.mine }));
      setGameErr((b && b.message) || err.message || "Couldn't make that move");
    }
    setGameBusy(false);
  };
  // A new game in the open chat: tic-tac-toe or Connect Four (you go
  // first), or Ludo (it waits for others to join).
  const startGame = (type, extra) => {
    setSheet(null); setGameOpen(null);
    const chatId = openIdRef.current;
    if (chatId) Promise.resolve(sendMessage(chatId, { kind: "game", game: Object.assign({ type }, extra || {}) })).catch(() => {});
  };
  // Chess: rated or friendly in a chat for two; a cup in a group.
  const askChess = (group) => {
    setGameOpen(null);
    if (group) { setSheet("cup-setup"); return; }
    setSheet("chess-mode");
    hellooApi.compete().then((r) => setChessRating(r && r.chess)).catch(() => {});
  };
  const startTtt = () => startGame("ttt");
  // Draw & Guess strokes: sent quietly, many a second, without holding up
  // the screen; the drawing comes back to everyone as the game updates.
  const drawStroke = (m, stroke) => hellooApi.gameMove(m.id, { action: "draw", stroke }, 0).then((r) => { if (r && r.message) putMessage(r.message); }).catch(() => {});
  // Fetch this phone's secret part of a game.
  const loadMine = (id) => hellooApi.gameMine(id).then((r) => { if (r && r.mine) setGameMine((all) => Object.assign({}, all, { [id]: r.mine })); }).catch(() => {});
  // A Sudoku or Emoji movie result, as a card built by the server.
  const shareDaily = (type, res) => {
    const chatId = openIdRef.current;
    if (!chatId || !res) return;
    Promise.resolve(sendMessage(chatId, { kind: "game", game: type === "puzzle" ? { type, day: res.day, level: res.kind, won: true, seconds: res.seconds } : type === "sudoku" ? { type, day: res.day, level: res.level, won: res.won, seconds: res.seconds, hints: res.hints, tries: res.mistakes } : { type, day: res.day, tries: res.score, rows: [res.results.map((ok) => (ok ? "g" : "x")).join("")] } })).catch(() => {});
  };
  // The Play sheet: a game for the chat, or one to play alone.
  const pickGame = (kind) => {
    setSheet(null);
    if (kind === "fruit") setPhalOpen(true);
    else if (kind === "word") setWordOpen(true);
    else if (kind === "sudoku") setSudokuOpen(true);
    else if (kind === "emoji") setEmojiOpen(true);
    else if (HELLOO_PUZZLES.some((x) => x.kind === kind)) setPuzzleOpen(kind);
    else if (kind === "chess") { const id = openIdRef.current; const ch = (threads[id] && threads[id].chat) || (chatRows || []).find((c) => c.id === id); askChess(Boolean(ch && ch.group)); }
    else startGame(kind);
  };
  // Today's Word of the day result, as a card: colours only, never letters.
  const shareWord = (word) => {
    const chatId = openIdRef.current;
    if (!chatId || !word) return;
    Promise.resolve(sendMessage(chatId, { kind: "game", game: { type: "word", day: word.day, tries: word.won ? (word.guesses || []).length : 0, rows: word.rows || [] } })).catch(() => {});
  };
  const answerOrder = async (messageId, status) => {
    setOrderBusy(messageId);
    try {
      const r = await hellooApi.orderStatus(messageId, status);
      if (r && r.message) setThreads((all) => (all[r.message.chatId] ? Object.assign({}, all, { [r.message.chatId]: Object.assign({}, all[r.message.chatId], { messages: all[r.message.chatId].messages.map((x) => (x.id === r.message.id ? r.message : x)) }) }) : all));
    } catch (err) {
      setToast(err.message || "Couldn't update the order");
    }
    setOrderBusy("");
  };

  const [payPinOpen, setPayPinOpen] = useStateH9(false);
  // One key for one payment, kept across the checks it may be asked for.
  const payKey = useRefH9("");
  // How this account confirms a payment: "pin", "device" or "face".
  const payCheck = () => (typeof GLOOBAL_PAYMENT_CHECK === "object" && GLOOBAL_PAYMENT_CHECK && GLOOBAL_PAYMENT_CHECK.method) || "pin";
  const startPay = async (person, chatId) => {
    // Location before the PIN, never after it (GLOOBAL's Send, 0189).
    if (!(await hellooLocationOk())) { setPay((p) => Object.assign({}, p, { error: HELLOO_LOCATION_NEEDED })); return; }
    payKey.current = `helloo-${hellooClientId()}`;
    if (payCheck() === "pin" || typeof withPaymentFaceCheck !== "function") { setPayPinOpen(true); return; }
    payNow(person, chatId, "");
  };
  const payNow = async (person, chatId, pinValue) => {
    setPayPinOpen(false);
    setPay((p) => Object.assign({}, p, { busy: true, error: "" }));
    try {
      const amount = Number(pay.amount);
      if (!payKey.current) payKey.current = `helloo-${hellooClientId()}`;
      if (!(await hellooLocationOk())) throw new Error(HELLOO_LOCATION_NEEDED);
      const funded = await hellooFundPayment(payWith, amount);
      const base = {
        senderSymbolId: user.symbolId,
        receiverSymbolId: person.gloobalId,
        amountBasis: "source",
        sourceAmount: amount,
        amount,
        note: pay.note,
        pin: pinValue || undefined,
        payMethod: funded.payMethod,
        essentialsDrawKey: funded.essentialsDrawKey,
        via: "helloo",
        fromCreator: payFromCreator,
        toCreator: person.side === "shop",
        idempotencyKey: payKey.current
      };
      // GLOOBAL's own loop: it answers whatever check the server asks for
      // (fingerprint / Face ID, or the face check) and sends the same
      // payment again with the approval.
      const result = typeof withPaymentFaceCheck === "function"
        ? await withPaymentFaceCheck(user.symbolId, (extra) => GloobalApi.sendTransaction(Object.assign({}, base, extra)))
        : await GloobalApi.sendTransaction(base);
      payKey.current = "";
      const referenceId = result && result.transaction && result.transaction.referenceId;
      if (referenceId) {
        // Filed under the choice picked, the way GLOOBAL's Send files it:
        // quietly, after the money moved, never failing the payment.
        if (pay.choiceId && typeof choicesTagQuietly === "function") choicesTagQuietly(referenceId, pay.choiceId);
        // A pay sticker goes out with its payment, sticker first.
        if (pay.sticker) { hellooStickerAmountSave(pay.sticker, amount); try { await sendMessage(chatId, { kind: "sticker", stickerId: pay.sticker }); } catch (e) { /* the money moved */ } }
        try { await sendMessage(chatId, { kind: "payment", referenceId }); } catch (e) { /* the money moved; the bubble can follow on refresh */ }
      }
      setPay({ amount: "", note: "", busy: false, error: "" });
      setSheet(null);
      setToast(`Paid ${hellooMoneyText(amount, me.currency)} · ${payMethodName(result && result.payMethod && /paylater/i.test(result.payMethod) ? "Gloobal PayLater" : result && result.payMethod && /essentials/i.test(result.payMethod) ? "Gloobal Essentials" : "Gloobal Bank")}`);
    } catch (err) {
      // The check could not be done, or this one needs the PIN after all.
      if (err && err.needPin && !pinValue) { setPay((p) => Object.assign({}, p, { busy: false, error: "" })); setToast(err.message || "Enter your PIN for this payment."); setPayPinOpen(true); return; }
      setPay((p) => Object.assign({}, p, { busy: false, error: gloobalApiIsUnreachable(err) ? "The GLOOBAL server is waking up. Try again in a moment." : err.message }));
    }
  };

  // ── Push ─────────────────────────────────────────────────────────────
  const [push, setPush] = useStateH9(() => (hellooPushSupported() ? (Notification.permission === "granted" ? "on" : Notification.permission === "denied" ? "blocked" : "off") : "unsupported"));
  useEffectH9(() => { if (signedIn && push === "on") hellooPushSync(false).then(setPush).catch(() => {}); }, [signedIn]);
  // The card on Home that asks (screens/Chats.jsx HellooPushAsk): until
  // notifications are on, or for a week after "Not now".
  const PUSH_ASK_LATER_KEY = "helloo.pushAsk.laterUntil.v1";
  const [pushLaterUntil, setPushLaterUntil] = useStateH9(() => { try { return Number(localStorage.getItem(PUSH_ASK_LATER_KEY)) || 0; } catch (e) { return 0; } });
  const onIphone = typeof navigator !== "undefined" && /iPhone|iPad|iPod/.test(navigator.userAgent || "");
  const showPushAsk = signedIn && Date.now() > pushLaterUntil && (push === "off" || (push === "unsupported" && onIphone));
  const pushAskLater = () => {
    const until = Date.now() + 7 * 864e5;
    try { localStorage.setItem(PUSH_ASK_LATER_KEY, String(until)); } catch (e) { /* private mode */ }
    setPushLaterUntil(until);
  };
  const turnOnPush = async () => {
    try {
      const state = await hellooPushSync(true);
      setPush(state);
      setToast(state === "on" ? "Notifications on" : state === "blocked" ? "Notifications are blocked in your browser settings" : state === "unsupported" ? "Install Helloo to your home screen for notifications" : "Notifications are off");
    } catch (err) {
      setToast("Could not turn notifications on");
    }
  };

  // ── Dial ─────────────────────────────────────────────────────────────
  const [dial, setDial] = useStateH9({ value: "", status: "", match: null });

  // ── Calls ────────────────────────────────────────────────────────────
  const [callLog, setCallLog] = useStateH9(null);
  const [together, setTogether] = useStateH9({}); // accountId -> stats
  useEffectH9(() => {
    if (screen !== "contact" || !openId) return;
    const t = threads[openId];
    const chat = (t && t.chat) || (chatRows || []).find((c) => c.id === openId);
    const who = chat && chat.person && chat.person.accountId;
    if (!who) return;
    hellooApi.together(who).then((r) => setTogether((all) => Object.assign({}, all, { [who]: r }))).catch(() => {});
    // A person's profile shows the shops they chose to show.
    if (!hellooIsBusiness(chat.person)) {
      hellooApi.personShops(who).then((r) => {
        const list = r.shops || [];
        askPhotos(list);
        setPersonShops((all) => Object.assign({}, all, { [who]: list }));
        list.forEach((c) => loadShopCard({ handle: c.handle, gloobalId: c.gloobalId }));
      }).catch(() => {});
    }
  }, [screen, openId]);
  const [personShops, setPersonShops] = useStateH9({}); // accountId -> shop cards
  const [reachBusy, setReachBusy] = useStateH9(false);
  // Who can reach me, just for one person — from their profile or the chat.
  const setPersonReach = (who, mode, price) => {
    setReachBusy(true);
    hellooApi.reachPerson(who, mode, price)
      .then((r) => { setTogether((all) => Object.assign({}, all, { [who]: Object.assign({}, all[who] || {}, r, { allowed: r.reachMode === "free" }) })); refreshMyReach(); })
      .catch((err) => setToast(err.message || "Couldn't change that. Try again."))
      .finally(() => setReachBusy(false));
  };
  const loadPersonReach = (who) => { if (who && !together[who]) hellooApi.together(who).then((r) => setTogether((all) => Object.assign({}, all, { [who]: r }))).catch(() => {}); };
  const [callFilter, setCallFilter] = useStateH9("all");
  const [callWhen, setCallWhen] = useStateH9("all");
  // Inside a chat: show only messages from a time (null: no filter bar).
  const [chatPeriod, setChatPeriod] = useStateH9(null);
  useEffectH9(() => { setChatPeriod(null); }, [openId]);
  // A period older than what is loaded loads older messages (a few pages).
  const periodPages = useRefH9(0);
  useEffectH9(() => {
    periodPages.current = 0;
  }, [chatPeriod, openId]);
  useEffectH9(() => {
    if (!openId || !chatPeriod || chatPeriod === "all") return;
    const t = threads[openId];
    if (!t || !t.more || !t.messages.length || periodPages.current >= 8) return;
    const oldest = t.messages.find((m) => m.id);
    if (oldest && new Date(oldest.at).getTime() > hellooPeriodRange(chatPeriod)[0]) { periodPages.current += 1; loadThread(openId, true); }
  }, [chatPeriod, openId, threads]);
  const [contactQuery, setContactQuery] = useStateH9("");
  // Naming a chat and making it private: { chatId, name, isPrivate, busy, error }.
  const [nameEdit, setNameEdit] = useStateH9(null);
  const openNameEdit = (chat, forced = false) => { setNameEdit({ chatId: chat.id, name: forced ? "" : chat.savedName || "", again: "", wasPrivate: forced ? false : Boolean(chat.private), oldName: forced ? "" : chat.savedName || "", isPrivate: forced ? true : Boolean(chat.private), forced, busy: false, error: "" }); setSheet("savename"); };
  const saveNameEdit = async () => {
    if (!nameEdit || nameEdit.busy) return;
    const name = String(nameEdit.name || "").replace(/\s+/g, " ").trim();
    if (nameEdit.isPrivate && name.length < HELLOO_PRIVATE_NAME_MIN) { setNameEdit(Object.assign({}, nameEdit, { error: `A private chat needs a name of ${HELLOO_PRIVATE_NAME_MIN} characters or more.` })); return; }
    if (name && (chatRows || []).some((c) => c.id !== nameEdit.chatId && hellooNameKey(c.savedName) === hellooNameKey(name))) { setNameEdit(Object.assign({}, nameEdit, { error: "You already use that name for another chat." })); return; }
    // Private has no way back, so its name is typed twice — whenever the
    // chat becomes private or its private name changes.
    const needsAgain = nameEdit.isPrivate && (!nameEdit.wasPrivate || hellooNameKey(name) !== hellooNameKey(nameEdit.oldName));
    if (needsAgain && hellooNameKey(nameEdit.again || "") !== hellooNameKey(name)) { setNameEdit(Object.assign({}, nameEdit, { error: "The two names are not the same. Type it again, exactly." })); return; }
    setNameEdit(Object.assign({}, nameEdit, { busy: true, error: "" }));
    try {
      await hellooApi.prefs(nameEdit.chatId, { savedName: name, private: nameEdit.isPrivate });
      const patch = { savedName: name, private: nameEdit.isPrivate };
      setChatRows((rowsNow) => (rowsNow || []).map((c) => (c.id === nameEdit.chatId ? Object.assign({}, c, patch) : c)));
      setThreads((all) => (all[nameEdit.chatId] && all[nameEdit.chatId].chat ? Object.assign({}, all, { [nameEdit.chatId]: Object.assign({}, all[nameEdit.chatId], { chat: Object.assign({}, all[nameEdit.chatId].chat, patch) }) }) : all));
      setSheet(null); setNameEdit(null); setQuery("");
      setToast(nameEdit.isPrivate ? "Private · opens only when you type its whole name" : name ? "Name saved" : "Name removed");
      refreshChats();
    } catch (err) {
      setNameEdit((now) => (now ? Object.assign({}, now, { busy: false, error: (err && err.message) || "Could not save that right now." }) : now));
    }
  };
  const releaseSheet = release && <HellooSheet label={release.mode === "give" ? "Release once for them" : "Open the released chat"} onClose={() => { setSheet(null); setRelease(null); }}><div data-testid="helloo-release-sheet"><div style={{ fontSize: 16, fontWeight: 800, color: T.ink, fontFamily: T.fontDisplay }}>{release.mode === "give" ? "Release once for them" : "A private chat, released for you"}</div><div style={{ fontSize: 12.5, color: T.inkSoft, marginTop: 6, lineHeight: 1.5 }}>{release.mode === "give" ? "For when they forgot what they saved this chat as. They see it once, within 10 minutes, after their own PIN — then they name it again and it is private again. Your name for it stays yours. Once a day at most." : "Enter your GLOOBAL PIN to open it, then give it a name. It becomes private again the moment you save."}</div><div style={{ marginTop: 14 }}><GloobalPinField testid="helloo-release-pin" value={release.pin} onChange={(v) => setRelease(Object.assign({}, release, { pin: v, error: "" }))} title="Your GLOOBAL PIN" /></div>{release.error ? <div data-testid="helloo-release-error" style={{ marginTop: 10, fontSize: 12.5, fontWeight: 700, color: "#DC2626" }}>{release.error}</div> : null}<div style={{ marginTop: 14 }}><HellooPrimary onClick={runRelease} disabled={release.busy || release.pin.length < 4}>{release.busy ? "Checking…" : release.mode === "give" ? "Release once" : "Open"}</HellooPrimary></div></div></HellooSheet>;
  const nameNeedsAgain = Boolean(nameEdit && nameEdit.isPrivate && (!nameEdit.wasPrivate || hellooNameKey(String(nameEdit.name || "").trim()) !== hellooNameKey(nameEdit.oldName)));
  const nameSheet = nameEdit && <HellooSheet label="Name this chat" onClose={() => { const forced = nameEdit && nameEdit.forced; setSheet(null); setNameEdit(null); if (forced) { setOpenId(null); setToast("Not saved · the chat is hidden again"); } }}><div style={{ fontSize: 16, fontWeight: 800, color: T.ink, fontFamily: T.fontDisplay }}>Name this chat</div><div style={{ fontSize: 12.5, color: T.inkSoft, marginTop: 4, lineHeight: 1.45 }}>Your own name for it. Only you see it — letters, numbers or symbols.</div><input data-testid="helloo-saved-name" value={nameEdit.name} maxLength={40} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} placeholder="Papa, ()+, anything" onChange={(e) => setNameEdit(Object.assign({}, nameEdit, { name: e.target.value, error: "" }))} style={{ width: "100%", boxSizing: "border-box", marginTop: 12, height: 46, borderRadius: 14, border: `1px solid ${T.line}`, background: T.surface, color: T.ink, fontSize: 15, fontWeight: 700, fontFamily: T.fontBody, padding: "0 14px", outline: "none" }} /><button type="button" role="switch" aria-checked={nameEdit.isPrivate} data-testid="helloo-private-switch" onClick={() => setNameEdit(Object.assign({}, nameEdit, { isPrivate: !nameEdit.isPrivate, error: "" }))} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, marginTop: 14, padding: 0, border: "none", background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14, fontWeight: 800, color: T.ink }}>Private chat</span><span style={{ display: "block", fontSize: 12, color: T.inkSoft, marginTop: 2, lineHeight: 1.45 }}>Appears only when you type its whole name. No notification, no count, no sound — you see new messages when you open it.</span></span><span aria-hidden="true" style={{ width: 44, height: 26, borderRadius: 999, background: nameEdit.isPrivate ? T.accent : T.line, position: "relative", flexShrink: 0 }}><span style={{ position: "absolute", top: 3, left: nameEdit.isPrivate ? 21 : 3, width: 20, height: 20, borderRadius: "50%", background: "#fff", transition: "left .18s" }} /></span></button>{nameNeedsAgain ? <><input data-testid="helloo-saved-name-again" value={nameEdit.again || ""} maxLength={40} autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} placeholder="Type the name again" onChange={(e) => setNameEdit(Object.assign({}, nameEdit, { again: e.target.value, error: "" }))} style={{ width: "100%", boxSizing: "border-box", marginTop: 12, height: 46, borderRadius: 14, border: `1px solid ${T.line}`, background: T.surface, color: T.ink, fontSize: 15, fontWeight: 700, fontFamily: T.fontBody, padding: "0 14px", outline: "none" }} /><div data-testid="helloo-private-warning" style={{ display: "flex", gap: 10, marginTop: 12, padding: "11px 12px", borderRadius: 14, background: "#FEF3C7", color: "#7C4A03", fontSize: 12.5, lineHeight: 1.45, fontWeight: 600 }}><HlLock size={16} color="#B45309" style={{ flexShrink: 0, marginTop: 1 }} /><span><b>There is no recovery.</b> If you forget this name, nobody can find this chat — not even you. If you both keep it private, they can release it once for you.</span></div></> : null}{nameEdit.error ? <div data-testid="helloo-name-error" style={{ marginTop: 10, fontSize: 12.5, fontWeight: 700, color: "#DC2626" }}>{nameEdit.error}</div> : null}<div style={{ marginTop: 16 }}><HellooPrimary onClick={saveNameEdit} disabled={nameEdit.busy}>{nameEdit.busy ? "Saving…" : "Save"}</HellooPrimary></div></HellooSheet>;
  const [call, setCall] = useStateH9(null); // { id, person, video, direction, state, reached, seconds, muted, cameraOff, speaker, iceServers, chatId, note }
  // What the caller sent while it was still ringing here (its offer and
  // network paths), used the moment Answer is tapped.
  const earlySignals = useRefH9([]);
  // The two waits while a broken line tries to come back (see makePeer).
  const dropTimers = useRefH9({ retry: null, give: null });
  // A call made small: it carries on (its screen stays mounted, hidden, so
  // the sound and video keep flowing) while a bar at the top leads back.
  const [callMin, setCallMin] = useStateH9(false);
  useEffectH9(() => { if (!call) setCallMin(false); }, [call]);
  const callRef = useRefH9(null);
  // A copy left open for weeks updates itself when it comes back to the
  // screen (GLOOBAL backend/services/api/appVersion.js) — never during a call.
  useEffectH9(() => { if (typeof gloobalWatchForNewVersion === "function") gloobalWatchForNewVersion(() => Boolean(callRef.current && callRef.current.state !== "ended")); }, []);
  callRef.current = call;
  const peerRef = useRefH9(null);
  const localRef = useRefH9(null);
  const toneRef = useRefH9(null);
  const localVideoRef = useRefH9(null);
  const remoteVideoRef = useRefH9(null);
  const remoteAudioRef = useRefH9(null);
  const openedOnLatest = useRefH9(false);
  const refreshCalls = useCallbackH9(() => hellooApi.calls().then((r) => setCallLog(r.calls || [])).catch(() => {}), []);
  useEffectH9(() => { if (signedIn) refreshCalls(); }, [signedIn, refreshCalls]);
  // ── The number on the app's icon (30 Nov) ───────────────────────────────
  // Unread messages plus missed calls not looked at yet. `iconCount` is
  // worked out further down, where the chats and calls are in their final
  // shape; this effect only carries it to the icon when it changes, and
  // takes it off on signing out. Opening Calls is "I have looked": the
  // missed ones stop counting, here and on the server.
  const [callsSeenAt, setCallsSeenAt] = useStateH9(hellooCallsSeenLoad);
  const iconCount = useRefH9(null);
  const iconShown = useRefH9(-1);
  // The number itself is the server's (GET /api/helloo/badge): every side
  // of the person, the same rule a push uses, so the icon no longer changes
  // between a push arriving and the app opening (audit C4, 3 Dec 2026).
  // What this phone counted only says WHEN to ask again, and stands in if
  // the server cannot be asked.
  const iconAsk = useRefH9(-1);
  const iconTimer = useRefH9(0);
  useEffectH9(() => {
    if (!signedIn) {
      if (iconShown.current !== 0) { iconShown.current = 0; hellooSetAppBadge(0); }
      return;
    }
    const local = iconCount.current;
    if (local === null || local === iconAsk.current) return;
    iconAsk.current = local;
    // One question at a time, a moment after the count settles. The timer
    // lives in a ref, not in this effect's cleanup: this effect runs on
    // every render, and a cleanup would cancel it before it ever fired.
    clearTimeout(iconTimer.current);
    iconTimer.current = setTimeout(() => {
      hellooApi.badge()
        .then((r) => (r && Number.isFinite(Number(r.total)) ? Number(r.total) : local))
        .catch(() => local)
        .then((n) => { if (n !== iconShown.current) { iconShown.current = n; hellooSetAppBadge(n); } });
    }, 800);
  });
  useEffectH9(() => () => clearTimeout(iconTimer.current), []);
  // When Calls was last looked at BEFORE this visit: missed calls after it
  // are the new ones (red, counted); the rest were seen. Taken as Calls
  // opens, before the next line marks everything seen.
  const [callsNewSince, setCallsNewSince] = useStateH9(0);
  useEffectH9(() => { if (signedIn && tab === "calls") setCallsNewSince(hellooCallsSeenLoad()); }, [signedIn, tab]);
  useEffectH9(() => {
    if (!signedIn || tab !== "calls") return;
    const at = Date.now();
    setCallsSeenAt(at); hellooCallsSeenSave(at);
    hellooApi.callsSeen().catch(() => {});
  }, [signedIn, tab, callLog ? callLog.length : 0]);
  // Back to the front: whatever came while the app was hidden is counted.
  useEffectH9(() => {
    if (!signedIn) return undefined;
    const onVisible = () => { if (document.visibilityState === "visible") { iconAsk.current = -1; refreshCalls(); } };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [signedIn, refreshCalls]);
  useEffectH9(() => { if (signedIn) loadInvites(); }, [signedIn, loadInvites]);
  // Open on whatever happened last: a message → Messages, a call → Calls.
  useEffectH9(() => {
    if (!signedIn || openedOnLatest.current || chatRows === null || callLog === null) return;
    openedOnLatest.current = true;
    if (hellooDeepLink()) return;
    setTab(hellooLatestSide(chatRows, callLog));
  }, [signedIn, chatRows, callLog]);
  useEffectH9(() => {
    if (!call || call.state !== "live") return undefined;
    const t = setInterval(() => setCall((c) => (c && c.state === "live" ? Object.assign({}, c, { seconds: c.seconds + 1 }) : c)), 1000);
    return () => clearInterval(t);
  }, [call && call.state]);
  // A paid call ends by itself when the caller's balance is used up (the
  // server ends it at the same moment, in case this phone is gone).
  const paidOver = Boolean(call && call.state === "live" && call.paid && call.paid.maxSeconds && call.seconds >= call.paid.maxSeconds);
  useEffectH9(() => { if (paidOver) { setToast(call.direction === "out" ? "Your balance ran out · the call has ended" : "Their balance ran out · the call has ended"); hangUp(); } }, [paidOver]);
  const stopTone = () => { if (toneRef.current) { toneRef.current.stop(); toneRef.current = null; } };
  const tearDown = () => {
    stopTone();
    clearTimeout(dropTimers.current.retry); clearTimeout(dropTimers.current.give);
    earlySignals.current = [];
    if (peerRef.current) { peerRef.current.close(); peerRef.current = null; }
    if (localRef.current) { localRef.current.getTracks().forEach((t) => t.stop()); localRef.current = null; }
    remoteStreamRef.current = null;
  };
  const endCallLocally = (status) => {
    tearDown();
    setCall((c) => (c ? Object.assign({}, c, { state: "ended", status }) : c));
    setTimeout(() => setCall((c) => (c && c.state === "ended" ? null : c)), 1400);
    refreshCalls();
  };
  // (26 Nov) The other person's sound always plays through its own sound
  // element — even in a video call, where the picture element is muted. A
  // phone may pause a picture when Helloo is not on screen; it keeps a
  // call's sound going. Both are attached again whenever the call screen
  // is drawn anew, and played again on coming back to Helloo.
  const remoteStreamRef = useRefH9(null);
  const attachRemote = () => {
    const c = callRef.current; const r = remoteStreamRef.current;
    if (!c || !r) return;
    for (const el of [remoteAudioRef.current, c.video ? remoteVideoRef.current : null]) {
      if (!el) continue;
      if (el.srcObject !== r) el.srcObject = r;
      if (el.paused && el.play) el.play().catch(() => {});
    }
  };
  const attachMedia = () => {
    const c = callRef.current;
    if (!c) return;
    if (localRef.current && localVideoRef.current && c.video) { if (localVideoRef.current.srcObject !== localRef.current) localVideoRef.current.srcObject = localRef.current; if (localVideoRef.current.paused && localVideoRef.current.play) localVideoRef.current.play().catch(() => {}); }
    attachRemote();
  };
  useEffectH9(() => { attachMedia(); }, [call && call.id, call && call.state]);
  const sendSignal = (callId, data) => { if (liveSend.current) liveSend.current({ type: "signal", callId, data }); };
  const makePeer = async (c) => {
    if (peerRef.current) return peerRef.current;
    const stream = localRef.current || (await hellooLocalMedia(c.video, "user"));
    localRef.current = stream;
    const peer = hellooPeer(c.iceServers, (data) => sendSignal(c.id, data), (remote) => {
      remoteStreamRef.current = remote;
      attachRemote();
    }, (state) => {
      const mine = () => peerRef.current === peer && callRef.current && callRef.current.id === c.id && callRef.current.state !== "ended";
      if (state === "connected") {
        clearTimeout(dropTimers.current.retry); clearTimeout(dropTimers.current.give);
        stopTone();
        setCall((x) => (x && x.id === c.id ? (x.state !== "live" ? Object.assign({}, x, { state: "live", seconds: 0, wasLive: true, reconnecting: false }) : x.reconnecting ? Object.assign({}, x, { reconnecting: false }) : x) : x));
      }
      // (26 Nov) The line broke during a call — a lift, a tunnel, Wi-Fi to
      // mobile data. Say so, and try fresh network paths: the caller makes
      // a new offer, the person called asks for one. Back within 15 s and
      // the call carries on; otherwise it has dropped.
      if (state === "disconnected" && mine() && callRef.current.state === "live") {
        setCall((x) => (x && x.id === c.id ? Object.assign({}, x, { reconnecting: true }) : x));
        clearTimeout(dropTimers.current.retry); clearTimeout(dropTimers.current.give);
        dropTimers.current.retry = setTimeout(() => {
          if (!mine() || peer.pc.connectionState === "connected") return;
          if (c.direction === "out") peer.offer(true).catch(() => {}); else sendSignal(c.id, { resend: true });
        }, 2500);
        dropTimers.current.give = setTimeout(() => {
          if (!mine() || peer.pc.connectionState === "connected") return;
          setToast("Call dropped · the connection was lost"); hangUp();
        }, 15000);
      }
      if (state === "failed" && mine()) {
        clearTimeout(dropTimers.current.retry); clearTimeout(dropTimers.current.give);
        setToast(callRef.current.wasLive || callRef.current.state === "live" ? "Call dropped · the connection was lost" : "The call could not connect on this network");
        hangUp();
      }
    });
    peer.addLocal(stream);
    peerRef.current = peer;
    attachMedia();
    return peer;
  };
  // A call that needs something first: a request (they haven't saved you)
  // or a paid call (they charge per minute, billed per second from your
  // balance). { person, video, rule, text, busy, kind, pin }
  const [callGate, setCallGate] = useStateH9(null);
  const startCall = async (person, video, paid) => {
    if (callRef.current) return;
    if (typeof RTCPeerConnection === "undefined" || !navigator.mediaDevices) { setToast("Calls need a newer browser"); return; }
    try {
      const stream = await hellooLocalMedia(video, "user");
      localRef.current = stream;
    } catch (err) {
      setToast(err && err.name === "NotAllowedError" ? (video ? "Allow the camera and microphone to make video calls" : "Allow the microphone to make calls") : "Could not use the microphone");
      return;
    }
    try {
      const r = await hellooApi.startCall(person.accountId || person.gloobalId, video, person.handle ? "" : "self", paid ? { paid: { perMinute: paid.perMinute, pin: paid.pin } } : null);
      const c = r.call;
      setCallGate(null);
      const out = { id: c.id, person, video: Boolean(video), direction: "out", state: "ringing", reached: Boolean(c.reached), seconds: 0, muted: false, cameraOff: false, speaker: false, iceServers: r.iceServers, chatId: c.chatId, paid: c.paid || null };
      setCall(out);
      callRef.current = out;
      toneRef.current = hellooTone("ringback"); toneRef.current.start();
      // Faster to connect: the offer and the network paths go out while it
      // rings, so Answer only has to say yes.
      makePeer(out).then((peer) => peer.offer()).catch(() => {});
      refreshCalls();
    } catch (err) {
      tearDown();
      const code = err && err.body && err.body.code;
      const rule = err && err.body && err.body.rule;
      // They haven't saved you: a call request. They charge: see your
      // balance and how long it lets you talk, then call.
      if (code === "call_needs_allow") { setCallGate({ kind: "ask", person, video, rule, text: "" }); return; }
      if (["call_payment_required", "call_wallet_empty", "call_other_money", "pin_wrong"].includes(code) && rule && rule.perMinute) {
        setCallGate({ kind: "pay", person, video, rule, busy: false });
        if (paid) setToast(err.message);
        return;
      }
      setCallGate((g) => (g ? Object.assign({}, g, { busy: false }) : g));
      setToast(code === "call_needs_allow" ? `${person.name.split(" ")[0]} takes calls only from people they've allowed. Message them first.` : code === "busy" ? err.message : gloobalApiIsUnreachable(err) ? "The GLOOBAL server is waking up. Try again." : err.message);
    }
  };
  // "Call back" from a missed-call notification: the person from that call.
  useEffectH9(() => {
    if (!pendingCallback || !callLog) return;
    const c = callLog.find((x) => String(x.chatId) === String(pendingCallback.chatId));
    setPendingCallback(null);
    if (c) startCall(hellooCallFrom(c, photos).person, pendingCallback.video);
  }, [pendingCallback, callLog]);
  // Say yes to the rate with your PIN (every call), then ring.
  // Nothing is paid now: the seconds are paid as the call runs.
  const callPaid = (pinGiven) => {
    const g = callGate;
    if (!g || g.kind !== "pay" || g.busy) return;
    const pinValue = pinGiven || null;
    if (!pinValue) { setCallGate(Object.assign({}, g, { pin: true })); return; }
    setCallGate(Object.assign({}, g, { pin: false, busy: true }));
    startCall(g.person, g.video, { perMinute: g.rule.perMinute, pin: pinValue });
  };
  const answerCall = async () => {
    const c = callRef.current;
    if (!c || c.direction !== "in") return;
    stopTone();
    try {
      // The microphone and the server's yes at the same time, not one after the other.
      const [r, stream] = await Promise.all([hellooApi.callAction(c.id, "answer"), localRef.current ? Promise.resolve(localRef.current) : hellooLocalMedia(c.video, "user")]);
      localRef.current = stream;
      setCall((x) => (x ? Object.assign({}, x, { state: "connecting", iceServers: r.iceServers }, r.call && r.call.paid ? { paid: r.call.paid } : {}) : x));
      const peer = await makePeer(Object.assign({}, c, { iceServers: r.iceServers }));
      const early = earlySignals.current.splice(0);
      const hasOffer = early.some((d) => d && d.sdp && d.sdp.type === "offer");
      for (const d of early.filter((x) => x && x.sdp)) await peer.handle(d).catch(() => {});
      for (const d of early.filter((x) => x && x.candidate)) await peer.handle(d).catch(() => {});
      if (!hasOffer) sendSignal(c.id, { resend: true });
    } catch (err) {
      setToast(err && err.body && err.body.code === "call_over" ? "That call has ended" : (err && err.name === "NotAllowedError" ? "Allow the microphone to answer" : err.message));
      endCallLocally("ended");
    }
  };
  const hangUp = async () => {
    const c = callRef.current;
    if (!c) return;
    // A paid call that ran: what it came to, counted the same way as the server.
    if (c.paid && c.paid.perMinute && c.state === "live" && c.seconds > 0) {
      const ran = Math.min(c.seconds, c.paid.maxSeconds || c.seconds);
      setToast(`${c.direction === "out" ? "Call cost" : "You earned"} ${hellooMoneyText(hellooCallCost(ran, c.paid.perMinute), c.paid.currency)} · ${hellooDuration(ran)}`);
    }
    const action = c.direction === "in" && c.state === "ringing" ? "decline" : "end";
    endCallLocally(c.state === "live" ? "ended" : action === "decline" ? "declined" : "cancelled");
    hellooApi.callAction(c.id, action).catch(() => {});
  };
  // Can't pick up: decline, and the caller gets a line from you in the chat.
  const replyToCall = async (text) => {
    const c = callRef.current;
    const line = String(text || "").replace(/\s+/g, " ").trim().slice(0, 80);
    if (!c || !line) return;
    const who = c.person; let chatId = c.chatId;
    hangUp();
    try {
      if (!chatId) { const r = await hellooApi.open(who.accountId); chatId = r && r.chat && r.chat.id; if (r && r.chat) setChatRows((rowsNow) => [r.chat, ...(rowsNow || []).filter((x) => x.id !== r.chat.id)]); }
      if (!chatId) throw new Error("Couldn't open the chat.");
      const sent = await sendMessage(chatId, { kind: "text", text: line });
      if (sent) setToast(`Declined · sent "${line.length > 28 ? line.slice(0, 28) + "…" : line}"`);
    } catch (err) { setToast((err && err.message) || "Declined · the message could not be sent"); }
  };
  // (26 Nov) Mute and camera off are told to the other phone too, so it
  // shows "muted" or the person's picture with "camera is off" — not a
  // black or frozen picture. It goes with the handshake, nowhere else.
  const tellMedia = (c) => { if (c && c.id) sendSignal(c.id, { media: { mic: !c.muted, cam: !c.cameraOff } }); };
  const toggleMute = () => { const s = localRef.current; const c = callRef.current; if (!s || !c) return; const next = Object.assign({}, c, { muted: !c.muted }); s.getAudioTracks().forEach((t) => { t.enabled = !next.muted; }); setCall((x) => (x && x.id === c.id ? Object.assign({}, x, { muted: next.muted }) : x)); tellMedia(next); };
  const toggleCamera = () => { const s = localRef.current; const c = callRef.current; if (!s || !c) return; const next = Object.assign({}, c, { cameraOff: !c.cameraOff }); s.getVideoTracks().forEach((t) => { t.enabled = !next.cameraOff; }); setCall((x) => (x && x.id === c.id ? Object.assign({}, x, { cameraOff: next.cameraOff }) : x)); tellMedia(next); };
  const toggleSpeaker = () => setCall((c) => (c ? Object.assign({}, c, { speaker: !c.speaker }) : c));
  // (26 Nov) Out of Helloo during a call (home screen, another app): the
  // call goes on. A phone stops the camera meanwhile, so the other person
  // is told "camera is off" instead of seeing a frozen picture; back in
  // Helloo, the sound and pictures are played again and the camera's real
  // state is told.
  useEffectH9(() => {
    if (typeof document === "undefined") return undefined;
    const onVis = () => {
      const c = callRef.current;
      if (!c || c.state === "ended" || c.state === "ringing") return;
      if (document.visibilityState === "hidden") { if (c.video && !c.cameraOff) sendSignal(c.id, { media: { mic: !c.muted, cam: false } }); return; }
      attachMedia();
      if (c.video) tellMedia(c);
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);
  // Flip (26 Nov): the camera in use is let go first, then the other one
  // opened (hellooOpenCamera) and sent in its place — the sound never
  // stops. If the other camera will not open, the one we had comes back.
  const flipping = useRefH9(false);
  const flipCamera = async () => {
    const c = callRef.current; const peer = peerRef.current; const s = localRef.current;
    if (!c || !peer || !s || flipping.current) return;
    flipping.current = true;
    const was = c.facing === "environment" ? "environment" : "user";
    const want = was === "environment" ? "user" : "environment";
    const size = { width: { ideal: 640 }, height: { ideal: 480 } };
    const sender = peer.pc.getSenders().find((x) => x.track && x.track.kind === "video");
    const old = s.getVideoTracks()[0];
    const oldId = old && old.getSettings ? old.getSettings().deviceId || "" : "";
    // Off the call first, then stopped: a camera stopped while still being
    // sent leaves the sending side stuck on its last picture.
    if (sender) await sender.replaceTrack(null).catch(() => {});
    if (old) { old.stop(); s.removeTrack(old); }
    let fresh = null; let facing = want; let failed = false;
    try { fresh = await hellooOpenCamera(want, size, oldId); } catch (e) {
      failed = true;
      try { fresh = await hellooOpenCamera(was, size, ""); facing = was; } catch (e2) { fresh = null; }
    }
    const track = fresh && fresh.getVideoTracks()[0];
    if (track && callRef.current && callRef.current.id === c.id) {
      track.enabled = !callRef.current.cameraOff;
      facing = hellooFacingOf(track, facing);
      if (sender) await sender.replaceTrack(track).catch(() => {});
      s.addTrack(track);
      if (localVideoRef.current) { localVideoRef.current.srcObject = null; localVideoRef.current.srcObject = s; localVideoRef.current.play && localVideoRef.current.play().catch(() => {}); }
      setCall((x) => (x && x.id === c.id ? Object.assign({}, x, { facing }) : x));
    } else if (track) { track.stop(); }
    if (failed || !track) setToast(track ? "Couldn't open the other camera" : "The camera stopped · try Flip again");
    flipping.current = false;
  };
  const onIncomingCall = (c) => {
    if (callRef.current) return; // already on a call: the server marks it missed/busy
    // (9 Dec) A call is on the everyday chat, never the private one, so it
    // rings with their name like any contact's.
    const hush = false;
    const person = hush ? Object.assign(hellooPersonFrom(c.person, null), { name: "Helloo call", photo: null, hasPhoto: false, gloobalId: "", handle: null }) : hellooPersonFrom(c.person, photos);
    if (!hush) askPhotos([c.person]);
    earlySignals.current = [];
    setCall({ id: c.id, person, video: Boolean(c.video), direction: "in", state: "ringing", seconds: 0, muted: false, cameraOff: false, speaker: false, iceServers: null, chatId: c.chatId, paid: c.paid || null });
    toneRef.current = hellooTone("ring"); toneRef.current.start();
    // Tell the caller it is ringing here.
    hellooApi.callAction(c.id, "ringing").catch(() => {});
  };
  // A call that was ringing before the app opened (a tapped notification).
  useEffectH9(() => {
    if (!signedIn) return;
    hellooApi.activeCall().then((r) => { if (r.call) onIncomingCall(r.call); }).catch(() => {});
  }, [signedIn]);
  // The country a typed mobile number is read with: your own, until you
  // pick another from GLOOBAL's list (tap the flag).
  const homeCountry = typeof ALL_COUNTRIES === "object" ? (ALL_COUNTRIES.find((c) => user && c.iso === user.countryIso) || ALL_COUNTRIES.find((c) => c.iso === "IN") || null) : null;
  const dialCountry = dial.country || homeCountry;
  const dialCode = (dialCountry && dialCountry.dialCode) || "+91";
  // By mobile number: looked up a moment after the typing stops.
  useEffectH9(() => {
    if (dial.mode === "id") return undefined;
    const digits = String(dial.phone || "").replace(/\D/g, "");
    if (digits.length < 7) { if (dial.status) setDial((d) => Object.assign({}, d, { status: "", match: null })); return undefined; }
    let gone = false;
    const t = setTimeout(() => {
      setDial((d) => Object.assign({}, d, { status: "looking" }));
      hellooApi.lookup(`${dialCode}${digits}`, "self")
        .then((r) => { if (!gone) setDial((d) => Object.assign({}, d, { status: "found", match: hellooPersonFrom(r.person, photos) })); askPhotos([r.person]); })
        .catch((err) => { if (!gone) { setDial((d) => Object.assign({}, d, { status: "none", match: null })); if (err && err.body && err.body.code === "person_is_you") setToast("That is your own number"); } });
    }, 550);
    return () => { gone = true; clearTimeout(t); };
  }, [dial.phone, dial.mode, dialCode]);
  useEffectH9(() => {
    if (dial.mode !== "id") return undefined;
    if (dial.value.length !== 12) { if (dial.status) setDial((d) => Object.assign({}, d, { status: "", match: null })); return undefined; }
    let gone = false;
    setDial((d) => Object.assign({}, d, { status: "looking" }));
    hellooApi.lookup(dial.value, "self")
      .then((r) => { if (!gone) setDial((d) => Object.assign({}, d, { status: "found", match: hellooPersonFrom(r.person, photos) })); askPhotos([r.person]); })
      .catch((err) => { if (!gone) { setDial((d) => Object.assign({}, d, { status: "none", match: null })); if (err && err.body && err.body.code === "person_is_you") setToast("That is your own GLOOBAL ID"); } });
    return () => { gone = true; };
  }, [dial.value, dial.mode]);

  // ── Scan ─────────────────────────────────────────────────────────────
  // Pay somebody by their GLOOBAL ID: their chat, with Pay open in it.
  const payGloobalId = (gloobalId) => {
    if (!gloobalId) return;
    if (gloobalId === user.symbolId) { setToast("That is your own code"); return; }
    Promise.resolve(openChatWith(gloobalId)).then(() => { setPay({ amount: "", note: "", busy: false, error: "" }); setSheet("pay"); }).catch(() => {});
  };
  useEffectH9(() => {
    if (!photoView) { setPhotoQr(null); return undefined; }
    if (typeof decodeGloobalQrFromImageFile !== "function" || typeof parseGloobalPayPayload !== "function") return undefined;
    let gone = false;
    setPhotoQr({ status: "looking" });
    fetch(photoView).then((r) => r.blob()).then((b) => decodeGloobalQrFromImageFile(b)).then((text) => {
      if (gone) return;
      const parsed = text ? parseGloobalPayPayload(String(text)) : null;
      if (!parsed || !parsed.gloobalId) { setPhotoQr({ status: "none" }); return; }
      if (user && parsed.gloobalId === user.symbolId) { setPhotoQr({ status: "found", gloobalId: parsed.gloobalId, person: null, mine: true }); return; }
      setPhotoQr({ status: "found", gloobalId: parsed.gloobalId, person: null });
      hellooApi.lookup(parsed.gloobalId).then((r) => { if (!gone) { setPhotoQr((q) => (q && q.gloobalId === parsed.gloobalId ? Object.assign({}, q, { person: hellooPersonFrom(r.person, photos) }) : q)); askPhotos([r.person]); } }).catch((err) => { if (!gone && err && err.body && err.body.code === "person_is_you") setPhotoQr((q) => (q ? Object.assign({}, q, { mine: true }) : q)); });
    }).catch(() => { if (!gone) setPhotoQr({ status: "none" }); });
    return () => { gone = true; };
  }, [photoView]);
  // A picture of a code chosen from the gallery on the scan screen.
  const onScanFile = (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file || typeof decodeGloobalQrFromImageFile !== "function") return;
    decodeGloobalQrFromImageFile(file).then((text) => { if (text) onScanned(text); else setToast("No GLOOBAL code in that picture"); });
  };
  const onScanned = (text) => {
    const parsed = typeof parseGloobalPayPayload === "function" ? parseGloobalPayPayload(String(text || "")) : null;
    if (!parsed || !parsed.gloobalId) { setToast("That is not a GLOOBAL code"); return; }
    setScreen(null);
    if (parsed.gloobalId === user.symbolId) { setToast("That is your own code"); return; }
    openChatWith(parsed.gloobalId);
  };

  // ── Back button ──────────────────────────────────────────────────────
  //
  // Every layer the app opens — a tab other than Chats, a screen, a chat,
  // their profile, a sheet, a PIN — is one step of the phone's Back. Back
  // closes the top one; only Back on Chats with nothing open leaves the
  // app. The count of open layers is kept equal to the history entries
  // this page has pushed, so closing something with an on-screen arrow
  // takes its entry away too and the next Back is never swallowed.
  const backDepth =
    (call ? 1 : 0) +
    (payPinOpen || orderPinOpen || reachPin || giveBackPin ? 1 : 0) +
    (held || heldChat ? 1 : 0) +
    (sheet ? 1 : 0) +
    (photoView ? 1 : 0) +
    (priceGate ? 1 : 0) +
    (screen === "contact" ? 1 : 0) +
    (openId ? 1 : 0) +
    (screen === "earnings" ? 2 : screen && screen !== "contact" ? 1 : 0) +
    (signedIn && tab !== "chats" ? 1 : 0) +
    (stage === "id" ? 1 : stage === "pin" || stage === "finger" ? 2 : 0) +
    backLayers;
  const closeThread = () => {
    cancelRecording(); setOpenId(null); setSheet(null); setReplyTo(null); refreshChats();
    if (backToContactsRef.current) { backToContactsRef.current = false; setScreen("contacts"); }
  };
  // ── Groups ───────────────────────────────────────────────────────────
  const startGroup = (kind) => {
    setSheet(null);
    setGroupNew({ kind, busy: false, error: "" });
    refreshContacts();
    setScreen("group-new");
  };
  // Somebody by their GLOOBAL ID or mobile number, for a group.
  const findForGroup = async (value) => {
    // A mobile number without its code is in your own country.
    const v = String(value || "").trim();
    const plain = v.replace(/[\s()-]/g, "");
    const home = (homeCountry && homeCountry.dialCode) || "+91";
    const id = /^\+\d{6,}$/.test(plain) ? plain : /^\d{6,}$/.test(plain) ? (plain.length > 10 ? `+${plain}` : `${home}${plain}`) : v;
    const r = await hellooApi.lookup(id, "self");
    askPhotos([r.person]);
    return hellooPersonFrom(r.person, photos);
  };
  const makeGroup = async ({ people, name, about }) => {
    if (!groupNew || groupNew.busy) return;
    setGroupNew((g) => Object.assign({}, g, { busy: true, error: "" }));
    try {
      const r = await hellooApi.groupCreate(groupNew.kind, name, people, about);
      setGroupNew(null);
      setScreen(null);
      if (r.chat) { setChatRows((rowsNow) => [r.chat, ...(rowsNow || []).filter((c) => c.id !== r.chat.id)]); openChat(r.chat.id); }
      setToast(hellooGroupResultText(r));
    } catch (err) {
      setGroupNew((g) => (g ? Object.assign({}, g, { busy: false, error: (err && err.message) || "Couldn't make the group" }) : g));
    }
  };
  const openGroupInfo = async (chatId) => {
    setSheet(null);
    setGroupInfo({ chatId, info: null, error: "" });
    setScreen("group-info");
    try {
      const r = await hellooApi.group(chatId);
      setGroupInfo({ chatId, info: r.group, error: "" });
      askPhotos(r.group.members || []);
    } catch (err) {
      setGroupInfo({ chatId, info: null, error: (err && err.message) || "Couldn't load the group" });
    }
  };
  const groupAct = async (fn, done) => {
    if (!groupInfo) return;
    try {
      await fn(groupInfo.chatId);
      if (done) setToast(done);
      const r = await hellooApi.group(groupInfo.chatId).catch(() => null);
      if (r) setGroupInfo((g) => (g && g.chatId === groupInfo.chatId ? Object.assign({}, g, { info: r.group }) : g));
      refreshChats();
      if (openIdRef.current === groupInfo.chatId) loadThread(groupInfo.chatId, false);
    } catch (err) { setToast((err && err.message) || "That didn't work"); }
  };
  const addToGroup = async ({ people }) => {
    if (!groupInfo || !people.length) return;
    setGroupNew((g) => Object.assign({}, g || { kind: "group" }, { busy: true, error: "" }));
    try {
      const r = await hellooApi.groupAdd(groupInfo.chatId, people);
      setGroupNew(null);
      setScreen("group-info");
      setToast(hellooGroupResultText(r));
      const fresh = await hellooApi.group(groupInfo.chatId).catch(() => null);
      if (fresh) setGroupInfo((g) => Object.assign({}, g, { info: fresh.group }));
      if (openIdRef.current === groupInfo.chatId) loadThread(groupInfo.chatId, false);
    } catch (err) {
      setGroupNew((g) => (g ? Object.assign({}, g, { busy: false, error: (err && err.message) || "Couldn't add them" }) : g));
    }
  };
  const leaveGroup = async (chatId) => {
    try {
      await hellooApi.groupLeave(chatId);
      setSheet(null);
      setScreen(null);
      setOpenId(null);
      setChatRows((rowsNow) => (rowsNow || []).filter((c) => c.id !== chatId));
      setToast("You left the group");
    } catch (err) { setToast((err && err.message) || "Couldn't leave right now"); }
  };
  const joinGroup = async (inv) => {
    setInviteBusy(inv.chatId);
    try {
      const r = await hellooApi.groupJoin(inv.chatId);
      setGroupInvites((list) => list.filter((x) => x.chatId !== inv.chatId));
      if (r.chat) setChatRows((rowsNow) => [r.chat, ...(rowsNow || []).filter((c) => c.id !== r.chat.id)]);
      openChat(inv.chatId);
    } catch (err) {
      setToast((err && err.message) || "Couldn't join right now");
      loadInvites();
    }
    setInviteBusy("");
  };
  const declineGroup = (inv) => {
    setGroupInvites((list) => list.filter((x) => x.chatId !== inv.chatId));
    hellooApi.groupDecline(inv.chatId).catch(() => {});
    setToast("Not joined · nobody is told");
  };
  const closeProfile = () => {
    if (backToContactsRef.current) { backToContactsRef.current = false; setOpenId(null); setScreen("contacts"); return; }
    setScreen(null);
  };
  useHellooBack(backDepth, () => {
    // Whatever is open on top (a sheet, a viewer, a picker) closes first.
    if (hellooBackLayers.list.length) { hellooBackLayers.list[hellooBackLayers.list.length - 1].close(); return undefined; }
    // (26 Nov) Back never ends a call, and never leaves Helloo during one
    // — leaving the page would cut it. On the call screen it makes the call
    // small (a green bar stays on top); while it rings it does nothing.
    if (call && call.state !== "ended" && !callMin) {
      if (!(call.state === "ringing" && call.direction === "in")) setCallMin(true);
      return "keep";
    }
    if (orderPinOpen) return setOrderPinOpen(false);
    if (payPinOpen) return setPayPinOpen(false);
    if (reachPin) return setReachPin(null);
    if (giveBackPin) return setGiveBackPin(null);
    if (held) return setHeld(null);
    if (heldChat) return setHeldChat(null);
    if (sheet) return setSheet(null);
    if (photoView) return closePhoto();
    if (priceGate) return setPriceGate(null);
    if (groupMember) return setGroupMember(null);
    if (screen === "group-add") { setGroupNew(null); return setScreen("group-info"); }
    if (screen === "group-info") return setScreen(null);
    if (screen === "group-new") { setGroupNew(null); return setScreen(null); }
    if (screen === "contact") return closeProfile();
    if (openId) { closeThread(); return undefined; }
    if (screen === "earnings") return setScreen(earningsFromMe.current ? "me" : "reach");
    if (typeof screen === "string" && screen.startsWith("app:")) { refreshApps(); return setScreen("apps"); }
    if (screen) return setScreen(null);
    if (signedIn && tab !== "chats") return setTab("chats");
    if (stage === "devcode") { devPending.current = null; setDevCode(""); setPin(""); return setStage("pin"); }
    if (stage === "pin" || stage === "finger") return setStage("id");
    if (call && call.state !== "ended") { setToast("You're on a call · tap the green bar to go back to it"); return "keep"; }
    return undefined;
  });

  // ── Shell ────────────────────────────────────────────────────────────
  // An open chat wears its own colours when it has them (yours alone, saved
  // with the chat); everywhere else the app's. Applied before anything draws.
  const chatThemeNow = openId && !screen ? ((((chatRows || []).find((c) => c.id === openId)) || {}).theme || (threads[openId] && threads[openId].chat && threads[openId].chat.theme) || "") : "";
  const themeNow = chatThemeNow && hellooFindTheme(chatThemeNow) ? chatThemeNow : themeKey;
  if (shownThemeRef.current !== themeNow + "|" + hellooSideNow()) { applyHellooTheme(themeNow); shownThemeRef.current = themeNow + "|" + hellooSideNow(); }
  const callGateLayer = <>
    {callGate && callGate.kind === "pay" ? <><HellooPaidCallSheet person={callGate.person} video={callGate.video} perMinute={callGate.rule.perMinute} currency={callGate.rule.currency} wallet={callGate.rule.wallet || null} busy={Boolean(callGate.busy)} onCall={() => callPaid()} onEarn={() => { setCallGate(null); setScreen(null); setOpenId(null); setTab("earn"); }} onClose={() => setCallGate(null)} /><PayPinModal open={Boolean(callGate.pin)} onClose={() => setCallGate((g) => Object.assign({}, g, { pin: false }))} amountLabel={`${hellooMoneyText(callGate.rule.perMinute, callGate.rule.currency)}/min`} onVerified={(pinValue) => callPaid(pinValue)} /></> : null}
    {callGate && callGate.kind === "ask" ? <HellooAskSheet person={callGate.person} kind="call" unknown={Boolean(callGate.rule && callGate.rule.unknown)} text={callGate.text} onText={(t) => setCallGate((g) => Object.assign({}, g, { text: t }))} onClose={() => setCallGate(null)} onSend={() => hellooApi.ask(callGate.person.accountId, String(callGate.text || "").trim(), "call").then(() => { setToast(`Call request sent to ${(callGate.person.handle || callGate.person.name || "").split(" ")[0]}`); setCallGate(null); }).catch((err) => setToast(err.message))} /> : null}
  </>;
  const shell = (children) => <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: T.bg }}>{callLayer}<div style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: callBar ? "calc(48px + env(safe-area-inset-top, 0px))" : 0 }}>{children}{callGateLayer}</div>{gReceipt && user && typeof LedgerProvider === "function" ? <LedgerProvider userId={user.accountId || "me"} currency={user.currency || "INR"}><ReceiptModal receipt={gReceipt} onClose={() => setGReceipt(null)} /></LedgerProvider> : null}{callBar}{typeof PaymentFaceHost === "function" ? <PaymentFaceHost /> : null}{forwardOf && signedIn ? <HellooShareInSheet share={{ text: forwardOf.kind === "text" ? forwardOf.text : `${forwardOf.kind === "voice" ? "Voice note" : forwardOf.kind === "video" ? "Clip" : "Photo"}${forwardOf.text ? ` · ${forwardOf.text}` : ""}`, file: null }} chats={(chatRows || []).map((c) => hellooChatRowFrom(c, photos))} onSend={sendForward} onClose={() => setForwardOf(null)} /> : null}{shareIn && shareIn.wa && signedIn ? <HellooWaImportSheet parsed={shareIn.wa} chats={(chatRows || []).map((c) => hellooChatRowFrom(c, photos))} onImport={importWa} onClose={() => setShareIn(null)} /> : null}{shareIn && !shareIn.wa && signedIn ? <HellooShareInSheet share={shareIn} chats={(chatRows || []).map((c) => hellooChatRowFrom(c, photos))} onSend={sendShareIn} onClose={() => setShareIn(null)} /> : null}{typeof BiometricPinFallbackModal === "function" ? <BiometricPinFallbackModal open={Boolean(pinFallback)} symbolId={user && user.symbolId} reason={pinFallback && pinFallback.reason} onResolve={resolvePinFallback} /> : null}{toast && <div role="status" style={{ position: "absolute", left: 16, right: 16, bottom: "calc(96px + env(safe-area-inset-bottom, 0px))", display: "flex", justifyContent: "center", zIndex: 300, pointerEvents: "none" }}><span style={{ background: T.ink, color: T.bg, borderRadius: 18, padding: "9px 16px", fontSize: 13, fontWeight: 700, fontFamily: T.fontBody, boxShadow: "0 8px 24px rgba(0,0,0,0.25)", textAlign: "center", maxWidth: "100%" }}>{toast}</span></div>}</div>;

  // ── A call fills the screen — or, made small, a bar at the top ───────
  // The call's screen is always the first thing in the shell while there
  // is a call, so it is never re-made (and never cut off) by moving between
  // full and small.
  const callBar = call && me && callMin ? <button data-testid="helloo-call-bar" onClick={() => setCallMin(false)} className="v2-tap" style={{ position: "absolute", top: 0, left: 0, right: 0, height: "calc(48px + env(safe-area-inset-top, 0px))", paddingTop: "env(safe-area-inset-top, 0px)", boxSizing: "border-box", zIndex: 280, display: "flex", alignItems: "center", justifyContent: "center", gap: 8, border: "none", background: "#0B9E6B", color: "#fff", fontFamily: T.fontBody, fontSize: 13.5, fontWeight: 800, cursor: "pointer", whiteSpace: "nowrap", overflow: "hidden" }}><HlPhone size={15} color="#fff" /><span>{call.state === "live" ? (call.reconnecting ? "Reconnecting…" : hellooDuration(call.seconds)) : call.state === "ringing" ? (call.direction === "in" ? "Incoming call" : "Calling…") : "Connecting…"}</span><span style={{ opacity: 0.85, maxWidth: 140, overflow: "hidden", textOverflow: "ellipsis" }}>· {call.person.handle || hellooName(call.person)}</span><span style={{ opacity: 0.85 }}>· Back to call</span></button> : null;
  const callLayer = call && me ? <div key="helloo-call" style={callMin ? { display: "none" } : { position: "absolute", inset: 0, zIndex: 200 }}><HellooCallScreen person={call.person} paid={Boolean(call.paid)} video={call.video} state={call.state} reached={Boolean(call.reached)} seconds={call.seconds} muted={call.muted} cameraOff={call.cameraOff} mirror={call.facing !== "environment"} speaker={call.speaker} reconnecting={Boolean(call.reconnecting)} theirMuted={Boolean(call.theirMuted)} theirCameraOff={Boolean(call.theirCameraOff)} incoming={call.direction === "in"} paidCall={call.paid || null} me={me} onReply={call.direction === "in" && call.state === "ringing" ? replyToCall : undefined} onAccept={answerCall} onEnd={hangUp} onMute={toggleMute} onCamera={toggleCamera} onSpeaker={toggleSpeaker} onFlip={flipCamera} onMinimise={() => setCallMin(true)} onChat={() => { if (call.chatId) { setCallMin(true); setScreen(null); openChat(call.chatId); } }} onShop={hellooIsBusiness(call.person) && call.person.gloobalId ? () => { const shopPerson = call.person; setCallMin(true); setScreen(null); Promise.resolve(openChatWith(shopPerson.accountId)).then(() => openMenu(shopPerson)); } : undefined} localVideoRef={localVideoRef} remoteVideoRef={remoteVideoRef} remoteAudioRef={remoteAudioRef} /></div> : null;
  if (locked && signedIn && me && !call) {
    // "Use PIN" works at any moment, even while the phone is still checking.
    const usePin = typeof gloobalPinFallbackHost === "function" ? async () => {
      if (pinFallback) return;
      setLockNote("");
      let ok = false;
      try { ok = await gloobalPinFallbackHost({ symbolId: user && user.symbolId, pinReason: "Confirm it's you to open Helloo." }); } catch (e) { ok = false; }
      if (ok && lockedRef.current) { setLocked(false); setUnlocking(false); if (typeof gloobalMarkAway === "function") gloobalMarkAway(); }
    } : unlock;
    return shell(<HellooLockScreen me={me} note={lockNote} checking={unlocking} onUnlock={unlock} onUsePin={usePin} onSignOut={() => { setLocked(false); signOut("Signed out"); }} />);
  }
  if (call && me && !callMin) return shell(null);


  if (stage === "splash" || stage === "splash-in") return shell(<HellooSplash intro={stage === "splash"} onSkip={stage === "splash" ? () => setStage("id") : undefined} />);
  if (stage === "welcome") return shell(<HellooWelcome hasGloobal={false} note={outNote} onEnterId={() => { setOutNote(""); setStage("id"); }} onCreateId={() => { setOutNote(""); setStage("join"); }} />);
  // No GLOOBAL ID yet: GLOOBAL's whole registration, here in Helloo. Once
  // the account and its PIN exist, Helloo signs in with them; if that
  // sign-in can't happen just now (a sleeping server), the number is left
  // on the sign-in screen so the PIN is all that's left to type.
  if (stage === "join") return shell(<HellooJoin country={idCountry} digits={idMode === "mobile" ? idMobile : ""} onCancel={() => setStage("id")} onLoginInstead={(c, d) => { if (c) setIdCountry(c); setIdMobile(d || ""); setIdMode("mobile"); setStage("id"); }} onDone={async ({ mobileNumber, country: madeIn, digits: madeDigits, pin: madePin }) => {
    const ok = await signInWith(mobileNumber, madePin);
    if (!ok) {
      if (madeIn) setIdCountry(madeIn);
      setIdMobile(madeDigits || "");
      setIdMode("mobile");
      setStage("id");
      setToast("Your GLOOBAL ID is made. Sign in with your PIN.");
    }
  }} />);
  if (stage === "id") return shell(<HellooIdScreen value={idValue} onChange={setIdValue} mode={idMode} onMode={setIdMode} mobile={idMobile} onMobile={setIdMobile} country={idCountry} onCountry={(c) => { setIdCountry(c); setIdMobile((m) => m.slice(0, gloobalMobileRange(c)[1])); }} status={idValue.length === 12 ? "ready" : ""} note={outNote} onNext={() => { setOutNote(""); setPin(""); setStage("finger"); }} onJoin={() => { setOutNote(""); setStage("join"); }} />);
  if (stage === "devcode") return shell(<GloobalCodeStep testid="helloo-device-code-step" title="New phone" subtitle={`This phone is new for this GLOOBAL ID. Enter the code sent to ${devSentTo}.`} value={devCode} length={6} onChange={(v) => { setDevError(""); setDevCode(v); }} onSubmit={() => { const p = devPending.current; if (p) signInWith(p.identifier, p.pin, devCode); }} busy={pinBusy} error={devError} onResend={() => { const p = devPending.current; setDevCode(""); if (p) GloobalApi.sendDeviceCode(p.identifier).catch(() => {}); }} onBack={() => { devPending.current = null; setDevCode(""); setDevError(""); setPin(""); setStage("pin"); }} />);
  if (stage === "finger") return shell(<HellooFingerprintStep who={idMode === "mobile" ? `${idDial} ${gloobalSpacedPhone(idMobile, idDial)}` : <ColoredGloobalId id={idValue} />} identifier={signInAs} onBack={() => setStage("id")} onSignedIn={signedInByFinger} onJoin={() => setStage("join")} />);
  if (stage === "pin") return shell(<LoginAuthScreen who={idMode === "mobile" ? `${idDial} ${gloobalSpacedPhone(idMobile, idDial)}` : <ColoredGloobalId id={idValue} />} forgotHref={HELLOO_GLOOBAL_SIGNUP} value={pin} length={HELLOO_PIN_LENGTH} onChange={setPin} onSubmit={() => submitPin(pin)} onBack={() => setStage("id")} revealed={pinShown} onToggleReveal={() => setPinShown((v) => !v)} waking={pinWaking} busy={pinBusy} />);
  if (stage === "back" && me) return shell(<HellooWelcomeBack me={me} onDone={() => setStage("app")} />);
  if (!me) return shell(<HellooSplash />);

  // ── Photo, full screen ───────────────────────────────────────────────
  if (photoView) {
    return shell(<div style={{ position: "absolute", inset: 0, background: "#000", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 50 }}>{photoMeta && photoMeta.kind === "video" ? <video src={photoView} controls controlsList="nodownload noremoteplayback" disablePictureInPicture onContextMenu={(e) => e.preventDefault()} autoPlay playsInline loop={!photoMeta.once} data-testid="helloo-snap-video" style={{ maxWidth: "100%", maxHeight: "100%", filter: hellooFx(photoMeta.fx) }} /> : <img src={photoView} alt="Photo" style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain", touchAction: "pinch-zoom", filter: hellooFx(photoMeta && photoMeta.fx) }} />}<div style={{ position: "absolute", top: "calc(14px + env(safe-area-inset-top, 0px))", left: 14, right: 14, display: "flex", justifyContent: "space-between", zIndex: 4 }}><NavBackButton onClick={closePhoto} />{!photoMeta || photoMeta.canSave ? <button onClick={savePhoto} aria-label="Save to phone" data-testid="helloo-snap-save" className="v2-tap" style={{ height: 40, padding: "0 14px", borderRadius: 999, border: "none", background: "rgba(255,255,255,0.18)", color: "#fff", display: "flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}><HlDownload size={16} color="#fff" />Save</button> : <span style={{ height: 40, padding: "0 12px", borderRadius: 999, background: "rgba(255,255,255,0.14)", color: "#fff", display: "flex", alignItems: "center", fontSize: 12, fontWeight: 800 }}>{photoMeta.once ? "See once · closes for good" : "Stays in Helloo · no saving"}</span>}</div>{photoQr && photoQr.status === "found" ? <div data-testid="helloo-photo-qr" style={{ position: "absolute", left: 14, right: 14, bottom: "calc(18px + env(safe-area-inset-bottom, 0px))", background: T.surface, borderRadius: 22, padding: 14, boxShadow: "0 20px 40px -18px rgba(0,0,0,0.6)", display: "flex", alignItems: "center", gap: 12 }}>{photoQr.person ? <HellooAvatar person={photoQr.person} size={46} /> : <span style={{ width: 46, height: 46, borderRadius: "50%", background: T.accentSoft, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><HlScan size={20} color={T.accent} /></span>}<span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 11, fontWeight: 800, letterSpacing: 0.8, color: T.inkFaint, textTransform: "uppercase" }}><GloobalWordmark /> QR</span><span style={{ display: "block", fontSize: 15.5, fontWeight: 800, color: T.ink, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{photoQr.mine ? "Your own code" : photoQr.person ? <HellooNameB p={photoQr.person} label={photoQr.person.handle ? <CreatorHandleText handle={photoQr.person.handle} icon={false} /> : photoQr.person.name} /> : "Finding who this is…"}</span><span style={{ display: "block", fontSize: 12, color: T.inkSoft, marginTop: 1, letterSpacing: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{photoQr.gloobalId}</span></span>{photoQr.mine ? null : <><button onClick={() => { const id = photoQr.gloobalId; setPhotoView(null); Promise.resolve(openChatWith(id)).catch(() => {}); }} aria-label="Message" className="v2-tap" style={{ width: 44, height: 44, borderRadius: "50%", border: "none", background: T.accentSoft, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}><HlChat size={19} color={T.accent} /></button><button onClick={() => { const id = photoQr.gloobalId; setPhotoView(null); payGloobalId(id); }} data-testid="helloo-photo-qr-pay" className="v2-tap" style={{ height: 44, padding: "0 18px", borderRadius: 999, border: "none", background: T.gradButton, color: "#fff", fontFamily: T.fontBody, fontSize: 14.5, fontWeight: 800, cursor: "pointer", flexShrink: 0 }}>Pay</button></>}</div> : null}</div>);
  }

  // ── A group's info, and adding people to it ──────────────────────────
  if (screen === "group-add" && groupInfo && groupInfo.info) {
    const gi = groupInfo.info;
    return shell(<HellooGroupNewScreen mode="add" kind={gi.kind} people={contacts} already={(gi.members || []).map((m) => m.accountId).concat((gi.invites || []).map((p) => p.accountId))} busy={Boolean(groupNew && groupNew.busy)} error={(groupNew && groupNew.error) || ""} onFind={findForGroup} onBack={() => { setGroupNew(null); setScreen("group-info"); }} onDone={addToGroup} />);
  }
  if (screen === "group-info" && groupInfo) {
    const gi = groupInfo.info;
    const gRow = (chatRows || []).find((c) => c.id === groupInfo.chatId);
    const gMuted = Boolean(gRow && gRow.muted);
    return shell(<><HellooGroupInfoScreen info={gi ? Object.assign({}, gi, { members: (gi.members || []).map((m) => Object.assign({}, m, { id: m.accountId, photo: photos[m.accountId] || null })) }) : null} error={groupInfo.error} muted={gMuted}
      onBack={() => setScreen(null)}
      onAdd={() => { setGroupNew({ kind: gi.kind, busy: false, error: "" }); refreshContacts(); setScreen("group-add"); }}
      onRename={() => setGroupRename({ name: gi.name, busy: false })}
      onMember={(m) => setGroupMember(m)}
      onUninvite={(p) => groupAct((id) => hellooApi.groupUninvite(id, p.accountId), "Invite taken back")}
      onMute={(on) => setPrefs(groupInfo.chatId, { muted: on })}
      onLeave={() => setSheet("confirm-leave")} />
      {groupMember && <HellooGroupMemberSheet member={groupMember} admin={Boolean(gi && gi.admin)} onClose={() => setGroupMember(null)}
        onMessage={() => { const m = groupMember; setGroupMember(null); setScreen(null); openChatWith(m.accountId); }}
        onAdmin={() => { const m = groupMember; setGroupMember(null); groupAct((id) => hellooApi.groupAdmin(id, m.accountId, !m.admin), m.admin ? `${m.name} is no longer an admin` : `${m.name} is an admin now`); }}
        onRemove={() => { const m = groupMember; setGroupMember(null); groupAct((id) => hellooApi.groupRemove(id, m.accountId), `${m.name} removed`); }} />}
      {groupRename && <HellooSheet label="Group name" onClose={() => setGroupRename(null)}><div style={{ fontSize: 16, fontWeight: 800, fontFamily: T.fontDisplay, color: T.ink }}>Group name</div><input value={groupRename.name} onChange={(e) => setGroupRename(Object.assign({}, groupRename, { name: e.target.value.slice(0, 60) }))} data-testid="helloo-group-rename-input" autoFocus style={{ width: "100%", boxSizing: "border-box", margin: "12px 0 14px", border: `1px solid ${T.line}`, borderRadius: 14, padding: "12px 14px", fontSize: 16, fontWeight: 700, color: T.ink, background: T.surface, outline: "none", fontFamily: T.fontBody }} /><HellooPrimary disabled={!groupRename.name.trim() || groupRename.busy} onClick={() => { const name = groupRename.name.trim(); setGroupRename(null); groupAct((id) => hellooApi.groupEdit(id, { name }), "Name changed"); }}>Save</HellooPrimary></HellooSheet>}
      {sheet === "confirm-leave" && <HellooSheet label="Leave group" onClose={() => setSheet(null)}><div style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>Leave {gi ? gi.name : "this group"}?</div><div style={{ fontSize: 13, color: T.inkSoft, marginTop: 6, lineHeight: 1.45 }}>You won't get its messages any more. To come back, an admin adds or invites you again.</div><div style={{ display: "flex", gap: 10, marginTop: 16 }}><HellooSecondary onClick={() => setSheet(null)}>Stay</HellooSecondary><HellooPrimary color={T.negative} onClick={() => leaveGroup(groupInfo.chatId)}>Leave</HellooPrimary></div></HellooSheet>}
    </>);
  }

  // ── A chat ───────────────────────────────────────────────────────────
  const thread = openId ? threads[openId] : null;
  if (openId && screen !== "contact") {
    const serverChat = (thread && thread.chat) || (chatRows || []).find((c) => c.id === openId) || null;
    const rowNow = (chatRows || []).find((c) => c.id === openId);
    const muted = Boolean((rowNow && rowNow.muted) || (serverChat && serverChat.muted));
    const person = serverChat ? hellooPersonFrom(serverChat.person, photos) : { id: "", name: "…", country: "" };
    // A group: its name at the top, each message signed by who wrote it,
    // and (in an announcement group) a bar only its admins can write in.
    const groupMeta = serverChat && serverChat.group ? serverChat.group : null;
    const groupPeople = (thread && thread.chat && thread.chat.group && thread.chat.group.people) || [];
    const groupNames = groupMeta ? Object.fromEntries(groupPeople.map((p) => [p.accountId, p.name || p.gloobalId || "Someone"])) : null;
    // The name at the top is the one you saved this chat under — except a
    // private chat reached by their ID, which shows only from now.
    const fresh = freshFrom[openId] || 0;
    if (rowNow && rowNow.savedName && !fresh) { person.accountName = person.name; person.name = rowNow.savedName; }
    const pres = presence[person.accountId];
    const iBlocked = isBlocked(person.accountId);
    if (pres && !iBlocked) {
      person.online = Boolean(pres.online);
      const seen = hellooLastSeenText(pres.lastSeenAt);
      if (!pres.online && seen) person.lastSeen = seen.replace(/^last seen /, "");
    }
    const allMsgs = thread ? (fresh ? thread.messages.filter((m) => !m.at || new Date(m.at).getTime() >= fresh - 2000) : thread.messages) : [];
    const msgs = chatPeriod && chatPeriod !== "all" ? allMsgs.filter((m) => !m.at || hellooInPeriod(m.at, chatPeriod)) : allMsgs;
    msgs.forEach((m) => { if (m.kind === "photo" && m.id && !m.localSrc && !mediaUrls[m.id] && (!m.view || !m.view.mode || m.view.mode === "keep" || (m.view.mode === "day" && new Date(m.view.expiresAt).getTime() > Date.now()))) loadMedia(m.id); });
    const firstName = (person.name || "").split(" ")[0];
    // Names for the players in a game: "You", the other person, or the group.
    const gameNames = Object.assign(groupNames ? Object.fromEntries(Object.entries(groupNames).map(([k, v]) => [k, String(v).split(" ")[0]])) : { [person.accountId]: firstName }, { [meId]: "You" });
    // A cup's game: open it if this phone has it loaded.
    const openCupGame = (id) => {
      setGameErr("");
      if (msgs.some((x) => x.id === id)) setGameOpen(id);
      else { setToast("That game is further up the chat"); if (thread && thread.more) loadThread(openId, true); }
    };
    const bubbles = hellooThreadBubbles(msgs, meId, serverChat && serverChat.theyReadAt, (m) => {
      if (m.kind === "call") return { onCallBack: () => startCall(person, Boolean(m.call && m.call.video)) };
      if (m.kind === "payment" && m.payment && m.payment.referenceId) return { onOpenReceipt: () => openGloobalReceipt(m.payment.referenceId) };
      if (m.ask && m.ask.amount > 0) return { onPayAsk: () => { setPay({ amount: String(m.ask.amount), note: m.ask.note || "", busy: false, error: "" }); setSheet("pay"); } };
      if (m.kind === "game" && m.id) {
        const type = m.game && m.game.type;
        if (type === "fruit") return { onPlay: () => setPhalOpen(true) };
        if (type === "word") return { onPlay: () => setWordOpen(true) };
        if (type === "sudoku") return { onPlay: () => setSudokuOpen(true) };
        if (type === "emoji") return { onPlay: () => setEmojiOpen(true) };
        if (type === "puzzle") return { onPlay: () => setPuzzleOpen((m.game && m.game.level) || "taara") };
        return { names: gameNames, onPlay: () => { setGameErr(""); setGameOpen(m.id); }, onAgain: type === "chess" ? () => askChess(false) : () => startGame(type || "ttt"), onAct: (body) => { setGameErr(""); moveGame(Object.assign({ chatId: openId }, m), body); }, onOpenGame: (id) => openCupGame(id), onCup: m.game && m.game.cup ? () => { setGameErr(""); setGameOpen(m.game.cup); } : undefined };
      }
      if (m.kind === "order" && m.id) return { onOpenReceipt: m.payment && m.payment.referenceId ? () => openGloobalReceipt(m.payment.referenceId) : undefined, statusBusy: orderBusy === m.id, onStatus: (status) => answerOrder(m.id, status), onRefund: () => { setPay({ amount: String((m.order && m.order.total) || ""), note: "Order sold out · money back", busy: false, error: "" }); setSheet("pay"); } };
      if (m.kind === "voice" && m.id) return { playing: voicePlay.id === m.id, progress: voicePlay.id === m.id ? voicePlay.progress : 0, onPlay: () => playVoice(m.id) };
      if (m.kind === "photo" || m.kind === "video") {
        const mode = (m.view && m.view.mode) || "keep";
        const mineMsg = m.from === meId;
        const legacy = !(m.view && m.view.mode);
        const meta = { id: m.id, kind: m.kind, fx: m.fx || "", canSave: mode === "keep" && (legacy || mineMsg || Boolean(m.view && m.view.save)), mine: mineMsg, once: mode === "once" && !mineMsg };
        // The first private one asks first: it is marked, and they are told.
        const guard = (fn) => () => { if (mineMsg || legacy || hellooWatchWarned(meId)) { fn(); return; } setWatchAsk({ go: fn }); };
        const src = (m.id && mediaUrls[m.id]) || m.localSrc || null;
        if (m.kind === "photo" && mode !== "once") return { src, onOpen: src ? guard(() => { setPhotoMeta(meta); setPhotoView(src); }) : undefined };
        // A clip, or a see-once photo: fetched when tapped, never before.
        return { busy: snapBusy === m.id, onOpen: m.id || src ? guard(() => openSnap(m, meta, src)) : undefined };
      }
      return null;
    }, groupMeta ? { them: firstName, people: groupNames, intro: groupMeta.kind === "announce" ? "Announcements · only admins post · nobody pays here" : "Group · nobody pays to message here" } : { them: firstName, shop: person.kind === "shop" || person.side === "shop" ? hellooName(person) : "" });
    const failed = allMsgs.filter((m) => m.failed).length;
    const strip = failed ? <button onClick={() => retryFailed(openId)} className="v2-tap" style={{ alignSelf: "center", display: "inline-flex", alignItems: "center", gap: 6, border: "none", borderRadius: 999, background: T.negative, color: "#fff", fontSize: 12, fontWeight: 800, padding: "6px 13px", margin: "4px 0 8px", cursor: "pointer", fontFamily: T.fontBody }}><HlRetry size={13} />{failed} not sent · Retry</button> : (thread && !thread.loaded ? <div style={{ alignSelf: "center", fontSize: 12, fontWeight: 700, color: T.inkFaint, margin: "10px 0" }}>Loading…</div> : null);
    const draft = drafts[openId] || "";
    const reply = replyTo && replyTo.chatId === openId ? replyTo : null;
    // A shop's assistant answered last (Business chat): one tap asks for a
    // person — the words the shop's handover listens for.
    const lastTheirs = (msgs || []).slice().reverse().find((m) => m.from !== meId && m.kind !== "note");
    const bizQuick = lastTheirs && lastTheirs.by && lastTheirs.by.kind === "system" ? [{ label: "Talk to a person", testid: "helloo-ask-person", onClick: () => deliver(openId, { kind: "text", text: "Talk to a person" }) }] : [];
    const sendText = () => {
      const text = draft.trim();
      if (!text) return;
      setDrafts((d) => Object.assign({}, d, { [openId]: "" }));
      setReplyTo(null);
      deliver(openId, Object.assign({ kind: "text", text }, reply ? { replyToId: reply.id, replyPreview: { id: reply.id, from: reply.fromAccount, preview: reply.preview } } : {}));
    };
    const heldMine = held && held.from === "me";
    const heldFresh = held && Date.now() - new Date(held.at).getTime() < 48 * 3600e3;
    const heldItems = held ? [
      held.kind !== "deleted" && [HlReply, "Reply", false, () => { setReplyTo({ chatId: openId, id: held.id, who: heldMine ? "yourself" : firstName, preview: held.preview, fromAccount: heldMine ? meId : person.accountId }); setHeld(null); }],
      (held.kind === "text" || (held.kind === "photo" && held.text)) && [HlCopy, "Copy text", false, async () => { try { await navigator.clipboard.writeText(held.text); setToast("Copied"); } catch (e) { setToast("Could not copy"); } setHeld(null); }],
      !heldMine && held.paidText && [HlRupee, "Give back…", false, () => { setHeld(null); setGiveBack({ percent: 50, busy: false }); setSheet("giveback"); }],
      heldMine && (held.kind === "photo" || held.kind === "video") && !held.gone && held.id && [HlShield, "Take it back · gone for both", true, () => { const id = held.id; setHeld(null); hellooApi.takeBack(id).then(() => { setMediaUrls((all) => { const next = Object.assign({}, all); delete next[id]; return next; }); loadThread(openId); setToast("Taken back · it opens for nobody now"); }).catch((err) => setToast((err && err.message) || "Couldn't take it back")); }],
      held.id && ["photo", "video", "voice", "text"].includes(held.kind) && !held.gone && (held.viewMode || "keep") === "keep" && (heldMine || !held.noForward) && [HlForward, "Forward", false, () => { setForwardOf(held); setHeld(null); }],
      [HlTrash, "Delete for me", true, () => deleteMessage(openId, held, false)],
      heldMine && heldFresh && held.kind !== "receipt" && held.kind !== "deleted" && [HlTrash, "Delete for everyone", true, () => deleteMessage(openId, held, true)]
    ].filter(Boolean) : [];
    const menuItems = groupMeta ? [
      [HlUsers, groupMeta.kind === "announce" ? "Announcement group info" : "Group info", false, null, () => openGroupInfo(openId)],
      [HlCalendar, chatPeriod && chatPeriod !== "all" ? "Find by date · on" : "Find by date", false, null, () => setSheet("find-date")],
      [HlPalette, "Chat colours", false, null, () => setSheet("chat-theme")],
      [muted ? HlBellOff : HlBell, "Notifications", false, muted ? "Muted" : "On for this group", (on) => { setPrefs(openId, { muted: !on }); setToast(on ? "Notifications on for this group" : "Muted · no notifications from this group"); }, !muted],
      [HlTrash, "Clear chat", false, null, () => { setSheet("confirm-clear"); }],
      [HlLogOut, groupMeta.kind === "announce" ? "Leave announcement group" : "Leave group", true, null, () => setSheet("confirm-leave")]
    ] : [
      [HlUser, "View profile", false, null, () => { setSheet(null); setScreen("contact"); }],
      // A person's chat is named by you, and can be private. A business comes
      // under its own name; what you choose for it is whether its paid
      // messages may show on Home.
      hellooIsBusiness(person)
        ? [HlHomeIcon, "Show on home", false, "Its paid messages", (on) => { if (rowNow) { setPrefs(openId, { offHome: !on }); setToast(on ? "Its paid messages show on home again" : "Kept off home · find it by typing its name"); } }, !(rowNow && rowNow.offHome)]
        : fresh ? null : [HlPencil, rowNow && rowNow.private ? "Private chat · change name" : rowNow && rowNow.savedName ? "Change name · make private" : "Name this chat · make private", false, null, () => { if (rowNow) openNameEdit(rowNow); }],
      // Both keep it private and they forgot their name: let them see it once.
      ...(!fresh && rowNow && rowNow.private && !hellooIsBusiness(person) ? [[HlLock, rowNow.releaseState ? `Release once for them · ${rowNow.releaseState.state === "opened" ? "opened" : rowNow.releaseState.state === "waiting" ? "waiting" : "ended"}` : "Release once for them", false, null, () => { setRelease({ chatId: openId, pin: "", busy: false, error: "", mode: "give" }); setSheet("release"); }]] : []),
      // Find by date lives here, not in the header: the header keeps just
      // video, call and ⋮. On while a period is set, so it reads as a filter.
      [HlCalendar, chatPeriod && chatPeriod !== "all" ? "Find by date · on" : "Find by date", false, null, () => setSheet("find-date")],
      // Every payment between you two, from your GLOOBAL history.
      person.gloobalId ? [HlWallet, "Payment history", false, null, () => openPayHistory(person)] : null,
      // This chat's own colours: it recolours behind the picker as you tap.
      [HlPalette, "Chat colours", false, null, () => setSheet("chat-theme")],
      [muted ? HlBellOff : HlBell, "Notifications", false, muted ? "Muted" : "On for this chat", (on) => { setPrefs(openId, { muted: !on }); setToast(on ? "Notifications on for this chat" : "Muted · no notifications from this chat"); }, !muted],
      // Private: turning it on asks for its name (typed twice — there is no
      // recovery); turning it off is one flip.
      ...(!fresh && rowNow && !hellooIsBusiness(person) ? [[HlLock, "Private chat", false, rowNow.private ? "Opens only by its name" : "Off", (on) => { if (on) openNameEdit(Object.assign({}, rowNow, { private: true })); else { setPrefs(openId, { private: false }); setToast("Not private any more · it shows in your chats"); } }, Boolean(rowNow.private)]] : []),
      // Saved for you as a person: on your personal side and every shop.
      ...(person.accountId && person.accountId !== meId ? [[HlUserPlus, "Saved contact", false, "On all your profiles", (on) => saveContact(Object.assign({}, person, { saved: !on }), on), contacts.some((c) => c.accountId === person.accountId && c.saved)]] : []),
      // Who can reach me, just for this person: Free, Pays per message, Never.
      ...(!hellooIsBusiness(person) && !iBlocked ? [[HlRupee, "Who can reach me", false, null, () => { loadPersonReach(person.accountId); setSheet("reach-person"); }]] : []),
      // An account that is both a person and a shop can move a chat to
      // its other side; the other person then sees that side's name.
      ...(primaryFace && hellooFaceNow.as && meId === user.accountId && rowNow ? [[primaryFace && rowNow.side === "self" ? HlStore : HlUser, rowNow.side === "self" ? `Move to ${primaryFace.name}` : "Move to Personal", false, null, () => { setSheet(null); moveSide(openId, rowNow.side === "self" ? "shop" : "self"); }]] : []),
      [HlTrash, "Clear chat", false, null, () => { setSheet("confirm-clear"); }],
      [HlBan, `Block ${firstName}`, true, iBlocked ? "Blocked" : "They can message you", (on) => setBlock(person, on), Boolean(iBlocked)]
    ];
    const card = reachCards[person.accountId];
    const rule = card && card.rule;
    const theyPaid = allMsgs.filter((m) => m.from === person.accountId && m.paid && m.paid.amount);
    const earnedHere = theyPaid.reduce((n, m) => n + Number(m.paid.amount || 0), 0);
    const showPaidStrip = !iBlocked && theyPaid.length > 0 && !allowedIds.has(person.accountId);
    const closedNote = rule && !rule.free && rule.closed ? <div style={{ display: "flex", alignItems: "center", gap: 10 }}><HlLock size={18} color={T.inkSoft} /><span style={{ flex: 1, fontSize: 13, color: T.inkSoft, lineHeight: 1.4 }}>{card.askPending ? `Your request is waiting for ${firstName}.` : rule.unknown ? `${firstName} hasn't saved you yet. Send a message request — free.` : (rule.kind === "business" ? `${firstName} doesn't take messages from businesses. Ask first, free.` : `${firstName} only takes requests from people they haven't allowed. Ask first, free.`)}</span>{!card.askPending && <button onClick={() => { setAskText(""); setSheet("ask"); }} className="v2-tap" style={{ flexShrink: 0, whiteSpace: "nowrap", border: "none", borderRadius: 999, background: T.accentSoft, color: T.accent, fontWeight: 800, fontSize: 13, padding: "8px 14px", cursor: "pointer", fontFamily: T.fontBody }}>Ask · free</button>}</div> : null;
    const announceNote = groupMeta && groupMeta.kind === "announce" && !groupMeta.admin ? <div data-testid="helloo-admins-only" style={{ display: "flex", alignItems: "center", gap: 10 }}><HlMegaphone size={18} color="#DB2777" /><span style={{ flex: 1, fontSize: 13, color: T.inkSoft, lineHeight: 1.4 }}>Only admins post here. To ask something, message an admin on their own.</span><button onClick={() => openGroupInfo(openId)} className="v2-tap" style={{ flexShrink: 0, whiteSpace: "nowrap", border: "none", borderRadius: 999, background: T.accentSoft, color: T.accent, fontWeight: 800, fontSize: 13, padding: "8px 14px", cursor: "pointer", fontFamily: T.fontBody }}>Admins</button></div> : null;
    const note = groupMeta ? announceNote : iBlocked ? <div style={{ display: "flex", alignItems: "center", gap: 10 }}><HlBan size={18} color={T.inkSoft} /><span style={{ flex: 1, fontSize: 13, color: T.inkSoft, lineHeight: 1.4 }}>You blocked {firstName}. They can't message you.</span><button onClick={() => setBlock(person, false)} className="v2-tap" style={{ flexShrink: 0, whiteSpace: "nowrap", border: "none", borderRadius: 999, background: T.accentSoft, color: T.accent, fontWeight: 800, fontSize: 13, padding: "8px 14px", cursor: "pointer", fontFamily: T.fontBody }}>Unblock</button></div> : closedNote;
    const paidStrip = showPaidStrip ? <HellooPaidMessageStrip person={person} earnedText={hellooMoneyText(earnedHere, theyPaid[0].paid.currency)} isBusiness={Boolean(person.handle)} onAllow={() => hellooApi.allow(person.accountId, true).then(() => { refreshMyReach(); setToast(`${firstName} reaches you free now`); }).catch((err) => setToast(err.message))} onBlock={() => setBlock(person, true)} onGiveBack={() => { setGiveBack({ percent: 50, busy: false }); setSheet("giveback"); }} /> : null;
    if (priceGate && priceGate.chatId === openId) {
      return shell(<><HellooPriceCard person={priceGate.person} price={priceGate.rule.price} currency={priceGate.rule.currency} viewerIsBusiness={priceGate.rule.kind === "business"} balance={priceGate.balance != null && !Number.isNaN(priceGate.balance) ? priceGate.balance : null} balanceCurrency={me.currency} busy={Boolean(priceGate.busy)} onAgree={() => payAndSend(priceGate)} onAsk={card && card.askPending ? undefined : () => { setPriceGate(null); setAskText(""); setSheet("ask"); }} onBack={() => setPriceGate(null)} /><PayPinModal open={Boolean(reachPin)} onClose={() => setReachPin(null)} amountLabel={hellooMoneyText(priceGate.rule.price, priceGate.rule.currency)} onVerified={(pinValue) => payAndSend(priceGate, pinValue)} /></>);
    }
    if (watchAsk) return shell(<><HellooScreen style={{ background: HT.chatBg || HT.wash }} /><HellooWatchWarning me={me} onClose={() => setWatchAsk(null)} onAgree={() => { const go = watchAsk.go; hellooWatchAgree(meId); setWatchAsk(null); go(); }} /></>);
    if (waOpen && waInfo) return shell(<HellooWaHistoryScreen chatId={openId} person={person} onBack={() => setWaOpen(false)} onRemoved={() => { try { localStorage.removeItem("helloo.wa." + openId); } catch (e) { /* fine */ } setWaInfo(null); setWaOpen(false); setToast("WhatsApp history removed from this phone"); }} />);
    if (snapCam) return shell(<HellooSnapCamera person={person} onClose={() => setSnapCam(false)} onSend={sendSnap} onToast={setToast} />);
    return shell(<HellooThreadScreen quickReplies={bizQuick} onGames={() => setSheet("games")} history={waInfo ? <HellooWaHistoryRow info={waInfo} onOpen={() => setWaOpen(true)} /> : null} onSnap={() => setSnapCam(true)} onSticker={(id, mine) => deliver(openId, Object.assign({ kind: "sticker", stickerId: id }, id === "mine" && mine ? { mine } : {}))} onPaySticker={(id) => { const st = HELLOO_STICKERS[id] || {}; const amt = hellooStickerAmount(id); setPay({ amount: amt ? String(amt) : "", note: st.words || "", busy: false, error: "", sticker: id }); setSheet("pay"); }} me={me} chat={{ id: openId, person, messages: bubbles }} onFindDate={() => setSheet("find-date")} dateOn={Boolean(chatPeriod && chatPeriod !== "all")} strip={<>{chatPeriod && chatPeriod !== "all" ? <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 12px", background: HT.barBg || T.surface, borderBottom: `1px solid ${T.line}` }}><HellooPeriodPill value={chatPeriod} onOpen={() => setSheet("find-date")} onClear={() => setChatPeriod(null)} />{msgs.length === 0 ? <span data-testid="helloo-period-empty" style={{ fontSize: 12.5, color: T.inkSoft }}>Nothing {hellooPeriodWords(chatPeriod)} in this chat.</span> : <span style={{ fontSize: 12, color: T.inkFaint, fontWeight: 700 }}>{msgs.length} {msgs.length === 1 ? "message" : "messages"}</span>}</div> : null}{paidStrip}{strip}</>} paidPrice={rule && !rule.free && !rule.closed ? rule.price : 0} paidCurrency={rule && rule.currency} typing={Boolean(typing[openId]) && !iBlocked} draft={draft} onDraft={(v) => onDraftChange(openId, v)} onSend={sendText} recording={recording} onMic={recording ? stopAndSend : startRecording} onCancelRecording={cancelRecording} hasOlder={Boolean(thread && thread.more)} onLoadOlder={() => loadThread(openId, true)} onPay={person.gloobalId ? () => { setPay({ amount: "", note: "", busy: false, error: "" }); setSheet("pay"); } : undefined} onAttach={() => setSheet("attach")} onMenu={person.handle && person.gloobalId && !iBlocked ? () => openMenu(person) : undefined} onMore={() => setSheet("menu")} onOpenPerson={() => (groupMeta ? openGroupInfo(openId) : setScreen("contact"))} onCall={!iBlocked && person.gloobalId ? () => startCall(person, false) : undefined} onVideo={!iBlocked && person.gloobalId ? () => startCall(person, true) : undefined} onMessageHold={(m) => setHeld(m)} replyTo={reply} onCancelReply={() => setReplyTo(null)} composerNote={note} onBack={closeThread}>
      {sheet === "pay" && <HellooPaySheet sticker={pay.sticker || ""} person={person} me={me} amount={pay.amount} onAmount={(a) => setPay((p) => Object.assign({}, p, { amount: a.replace(/^0+/, ""), error: "" }))} note={pay.note} onNote={(n) => setPay((p) => Object.assign({}, p, { note: n }))} choiceId={pay.choiceId || null} onChoice={(id) => setPay((p) => Object.assign({}, p, { choiceId: id }))} busy={pay.busy} error={pay.error} funding={payFunding(person, pay.amount, true)} blockPay={payBlocked} onClose={() => { if (!pay.busy) setSheet(null); }} onSend={() => startPay(person, openId)} />}
      {sheet === "shopmenu" && <HellooShopMenuSheet shop={person} items={menu.items} basket={menu.basket} onAdd={(it) => menuBump(it, 1)} onRemove={(it) => menuBump(it, -1)} totalText={hellooMoneyText(menuTotal, menuCurrency)} note={menu.note} onNote={(v) => setMenu((m) => Object.assign({}, m, { note: v }))} busy={menu.busy} error={menu.error} loadError={menu.loadError} paidAlready={Boolean(menu.paidRef)} funding={menu.paidRef ? null : payFunding(person, menuTotal, menuCurrency === me.currency)} blockPay={!menu.paidRef && payBlocked} onPay={async () => { if (menu.paidRef) { orderNow(person, openId, ""); return; } if (!(await hellooLocationOk())) { setMenu((m) => Object.assign({}, m, { error: HELLOO_LOCATION_NEEDED })); return; } setOrderPinOpen(true); }} onClose={() => { if (!menu.busy) setSheet(null); }} />}
      <PayPinModal open={orderPinOpen} onClose={() => setOrderPinOpen(false)} amountLabel={hellooMoneyText(menuTotal, menuCurrency)} onVerified={(pinValue) => orderNow(person, openId, pinValue)} />
      {sheet === "games" && <HellooGamesSheet person={person} group={Boolean(serverChat && serverChat.group)} onClose={() => setSheet(null)} onPick={pickGame} />}
      {sheet === "chess-mode" && <HellooChessModeSheet person={person} rating={chessRating} onPick={(rated) => startGame("chess", rated ? { rated: true } : null)} onRanks={() => { setSheet(null); setRanksOpen({ group: null }); }} onClose={() => setSheet(null)} />}
      {sheet === "cup-setup" && <HellooCupSetupSheet groupName={person.name} count={groupPeople.length} onStart={(opts) => startGame("cup", opts)} onClose={() => setSheet(null)} />}
      {ranksOpen && <HellooChessRanksScreen group={ranksOpen.group} onClose={() => setRanksOpen(null)} />}
      {gameOpen && (() => {
        const gm = bubbles.find((b) => b.id === gameOpen && b.kind === "game");
        if (!gm) return null;
        const type = (gm.game && gm.game.type) || "ttt";
        const at = Object.assign({ chatId: openId }, gm);
        const close = () => { setGameOpen(null); setGameErr(""); };
        if (type === "c4") return <HellooC4Sheet m={gm} person={person} busy={gameBusy} error={gameErr} onMove={(col) => moveGame(at, { col })} onAgain={() => startGame("c4")} onClose={close} />;
        if (type === "ludo") return <HellooLudoSheet m={gm} busy={gameBusy} error={gameErr} onAct={(body) => moveGame(at, body)} onAgain={() => startGame("ludo")} onClose={close} />;
        const common = { m: gm, person, busy: gameBusy, error: gameErr, onAct: (body) => moveGame(at, body), onAgain: () => startGame(type), onClose: close, mine: gameMine[gm.id] || null };
        const ranks = () => setRanksOpen({ group: groupMeta ? { id: openId, name: person.name } : null });
        if (type === "chess") return <HellooChessSheet {...common} onMove={(body) => moveGame(at, body)} onAgain={() => askChess(false)} onCup={gm.game.cup ? () => setGameOpen(gm.game.cup) : undefined} onRanks={ranks} />;
        if (type === "cup") return <HellooCupSheet m={gm} games={Object.fromEntries(bubbles.filter((b) => b.kind === "game" && b.game && b.game.cup === gm.id).map((b) => [b.id, b]))} busy={gameBusy} error={gameErr} onAct={(body) => moveGame(at, body)} onOpenGame={openCupGame} onRanks={ranks} onClose={close} />;
        if (type === "snakes") return <HellooSnakesSheet {...common} />;
        if (type === "dots") return <HellooDotsSheet {...common} />;
        if (type === "bingo") return <HellooMineLoader id={gm.id} k={`${gm.game.status}:${(gm.game.ready || []).join()}:${gm.mySeat}`} load={loadMine}><HellooBingoSheet {...common} /></HellooMineLoader>;
        if (type === "battle") return <HellooMineLoader id={gm.id} k={`${gm.game.status}:${(gm.game.ready || []).join()}`} load={loadMine}><HellooBattleSheet {...common} /></HellooMineLoader>;
        if (type === "draw") return <HellooMineLoader id={gm.id} k={`${gm.game.status}:${gm.game.round}:${gm.mySeat}`} load={loadMine}><HellooDrawSheet {...common} onDraw={(stroke) => drawStroke(at, stroke)} /></HellooMineLoader>;
        return <HellooTttSheet m={gm} person={person} busy={gameBusy} error={gameErr} onMove={(cell) => moveGame(at, { cell })} onAgain={startTtt} onClose={close} />;
      })()}
      {wordOpen && <HellooWordScreen onClose={() => setWordOpen(false)} onShare={shareWord} />}
      {sudokuOpen && <HellooSudokuScreen onClose={() => setSudokuOpen(false)} onShare={(res) => shareDaily("sudoku", res)} />}
      {emojiOpen && <HellooEmojiScreen onClose={() => setEmojiOpen(false)} onShare={(res) => shareDaily("emoji", res)} />}
      {puzzleOpen && <HellooPuzzleScreen kind={puzzleOpen} onClose={() => setPuzzleOpen(null)} onShare={(res) => shareDaily("puzzle", res)} />}
      {phalOpen && <HellooPhalKaat onClose={() => setPhalOpen(false)} onSend={(score) => { Promise.resolve(sendMessage(openId, { kind: "game", game: { type: "fruit", score } })).catch(() => {}); }} />}
      {sheet === "attach" && <HellooAttachSheet onClose={() => setSheet(null)} items={[[HlImage, "Gallery", "#7C3AED", () => galleryRef.current && galleryRef.current.click()], [HlCamera, "Camera", "#DB2777", () => cameraRef.current && cameraRef.current.click()], ...(person.gloobalId ? [[HlRupee, "Pay", "#0B7A57", () => { setPay({ amount: "", note: "", busy: false, error: "" }); setSheet("pay"); }]] : [])]} />}
      {sheet === "menu" && <HellooThreadMenu chat={{ person: Object.assign({}, person, { id: person.gloobalId }) }} items={menuItems.filter(Boolean)} onClose={() => setSheet(null)} />}
      {sheet === "savename" && nameSheet}
      {sheet === "release" && release && releaseSheet}
      {sheet === "pay-history" && payHist && <HellooSheet label="Payment history" onClose={() => setSheet(null)}><div data-testid="helloo-pay-history"><div style={{ fontSize: 17, fontWeight: 800, fontFamily: T.fontDisplay, color: T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>Payments with {firstName || hellooName(person)}</div>{payHist.rows === null ? <div style={{ padding: "26px 0", textAlign: "center", fontSize: 13, color: T.inkSoft }}>Loading your GLOOBAL history…</div> : payHist.error ? <div style={{ padding: "26px 0", textAlign: "center", fontSize: 13, color: T.negative, fontWeight: 700 }}>{payHist.error}</div> : !payHist.rows.length ? <div style={{ padding: "26px 0", textAlign: "center", fontSize: 13, color: T.inkSoft }}>No payments between you two yet.</div> : <>{(() => {
        const cur = (me && me.currency) || user.currency || "INR";
        const sum = (dir) => payHist.rows.filter((t) => (dir === "in" ? t.direction === "received" : t.direction !== "received") && (!t.currency || t.currency === cur)).reduce((a, t) => a + (Number(t.amount) || 0), 0);
        const box = (label, v, color) => <span style={{ flex: 1, minWidth: 0, background: T.surface, borderRadius: 14, padding: "10px 12px", boxShadow: T.shadowCard }}><span style={{ display: "block", fontSize: 11, fontWeight: 700, color: T.inkSoft }}>{label}</span><span style={{ display: "block", fontSize: 15, fontWeight: 800, color, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{hellooMoneyText(v, cur)}</span></span>;
        return <div style={{ display: "flex", gap: 8, margin: "12px 0" }}>{box("You paid", sum("out"), T.ink)}{box("You got", sum("in"), HT.free)}</div>;
      })()}<div style={{ borderRadius: 18, background: T.surface, boxShadow: T.shadowCard, overflow: "hidden", maxHeight: "52vh", overflowY: "auto" }}>{payHist.rows.map((t, k) => { const got = t.direction === "received"; return typeof TransactionRow === "function" ? <TransactionRow key={t.txnId || k} t={t} color={got ? (T.txnIn || HT.free) : (T.txnOut || T.ink)} sign={got ? "+" : "−"} ccyCode={(me && me.currency) || "INR"} isFirst={k === 0} onSelect={() => { const b = buildGloobalReceipt(t, payHist.h); if (b) { setSheet(null); setGReceipt(b); } }} /> : null; })}</div><div style={{ fontSize: 11.5, color: T.inkFaint, textAlign: "center", marginTop: 10 }}>From your GLOOBAL history · tap one for its receipt</div></>}</div></HellooSheet>}
      {sheet === "chat-theme" && <HellooChatThemeSheet current={chatThemeNow} onPick={(k) => setPrefs(openId, { theme: k })} onClose={() => setSheet(null)} />}
      {sheet === "find-date" && <HellooDateSheet title="Find messages by date" value={chatPeriod || "all"} marks={new Set(allMsgs.filter((m) => m.at).map((m) => hellooDayKey(new Date(m.at))))} onClose={() => setSheet(null)} onPick={(k) => { setSheet(null); setChatPeriod(k === "all" ? null : k); }} />}
      {sheet === "reach-person" && <HellooSheet label="Who can reach me" onClose={() => setSheet(null)}><div style={{ fontSize: 16, fontWeight: 800, fontFamily: T.fontDisplay, color: T.ink }}>Who can reach me</div><div style={{ fontSize: 12.5, color: T.inkSoft, margin: "3px 0 12px" }}>Just for {firstName}. Everyone else follows your usual settings.</div><HellooReachChoice who={firstName} reach={together[person.accountId] && together[person.accountId].reachMode ? together[person.accountId] : null} busy={reachBusy} onChange={(mode, price) => setPersonReach(person.accountId, mode, price)} /></HellooSheet>}
      {sheet === "confirm-leave" && groupMeta && <HellooSheet label="Leave group" onClose={() => setSheet(null)}><div style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>Leave {person.name}?</div><div style={{ fontSize: 13, color: T.inkSoft, marginTop: 6, lineHeight: 1.45 }}>You won't get its messages any more. To come back, an admin adds or invites you again.</div><div style={{ display: "flex", gap: 10, marginTop: 16 }}><HellooSecondary onClick={() => setSheet(null)}>Stay</HellooSecondary><HellooPrimary color={T.negative} onClick={() => leaveGroup(openId)}>Leave</HellooPrimary></div></HellooSheet>}
      {sheet === "confirm-clear" && <HellooSheet label="Clear chat" onClose={() => setSheet(null)}><div style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>Clear this chat?</div><div style={{ fontSize: 13, color: T.inkSoft, marginTop: 6, lineHeight: 1.45 }}>Every message disappears for you. {groupMeta ? "Everyone else" : firstName} still has them. Payments stay in your GLOOBAL history.</div><div style={{ display: "flex", gap: 10, marginTop: 16 }}><HellooSecondary onClick={() => setSheet(null)}>Cancel</HellooSecondary><HellooPrimary color={T.negative} onClick={() => { setSheet(null); clearChat(openId, false); }}>Clear chat</HellooPrimary></div></HellooSheet>}
      {held && <HellooMessageActions m={held} reactions={false} items={heldItems} onClose={() => setHeld(null)} />}
      {sheet === "ask" && <HellooAskSheet person={person} unknown={Boolean(rule && rule.unknown)} text={askText} onText={setAskText} priceText={rule && !rule.free && !rule.closed ? `${hellooMoneyText(rule.price, rule.currency)}/message` : ""} onClose={() => setSheet(null)} onSend={() => hellooApi.ask(person.accountId, askText.trim()).then(() => { setSheet(null); setToast(`Request sent to ${firstName}`); refreshCard(person.accountId); }).catch((err) => setToast(err.message))} />}
      {sheet === "giveback" && <HellooRefundSheet person={person} earnedValue={earnedHere} earnedText={hellooMoneyText(earnedHere, me.currency)} currency={me.currency} percent={giveBack.percent} onPercent={(v) => setGiveBack((g) => Object.assign({}, g, { percent: v }))} onRefund={() => setGiveBackPin({ person, chatId: openId, earned: earnedHere, percent: giveBack.percent })} onClose={() => { if (!giveBack.busy) setSheet(null); }} />}
      <PayPinModal open={Boolean(giveBackPin)} onClose={() => setGiveBackPin(null)} amountLabel={giveBackPin ? hellooMoneyText(Math.round(giveBackPin.earned * giveBackPin.percent) / 100, me.currency) : ""} onVerified={(pinValue) => giveBackPin && giveBackNow(giveBackPin.person, giveBackPin.chatId, giveBackPin.earned, giveBackPin.percent, pinValue)} />
      {!priceGate && <PayPinModal open={Boolean(reachPin)} onClose={() => setReachPin(null)} amountLabel={reachPin ? hellooMoneyText(reachPin.rule.price, reachPin.rule.currency) : ""} onVerified={(pinValue) => reachPin && payAndSend(reachPin, pinValue)} />}
      <input ref={galleryRef} type="file" accept="image/*" style={{ display: "none" }} onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; pickPhoto(f); }} />
      <input ref={cameraRef} type="file" accept="image/*" capture="environment" style={{ display: "none" }} onChange={(e) => { const f = e.target.files && e.target.files[0]; e.target.value = ""; pickPhoto(f); }} />
      <PayPinModal open={payPinOpen} onClose={() => setPayPinOpen(false)} amountLabel={hellooMoneyText(Number(pay.amount) || 0, me.currency)} onVerified={(pinValue) => payNow(person, openId, pinValue)} />
    </HellooThreadScreen>);
  }

  // ── Their profile ────────────────────────────────────────────────────
  if (openId && screen === "contact") {
    const serverChat = (thread && thread.chat) || (chatRows || []).find((c) => c.id === openId) || null;
    const rowNow = (chatRows || []).find((c) => c.id === openId);
    const muted = Boolean((rowNow && rowNow.muted) || (serverChat && serverChat.muted));
    const person = serverChat ? hellooPersonFrom(serverChat.person, photos) : { id: "", name: "", country: "" };
    const pres = presence[person.accountId];
    const iBlocked = isBlocked(person.accountId);
    const firstName = (person.name || "").split(" ")[0];
    // The profile's Media: pictures load as they are listed; a clip or a
    // voice note is asked for when it is tapped.
    const mediaList = profileMedia && profileMedia.chatId === openId ? profileMedia.list : [];
    mediaList.forEach((m) => { if (m.kind === "photo" && m.id && !mediaUrls[m.id]) loadMedia(m.id); });
    const mediaState = profileMedia && profileMedia.chatId === openId ? { loading: profileMedia.loading, counts: profileMedia.counts, items: mediaList.map((m) => {
      const mineMsg = m.from === meId;
      const legacy = !(m.view && m.view.mode);
      const meta = { id: m.id, kind: m.kind, fx: m.fx || "", canSave: legacy || mineMsg || Boolean(m.view && m.view.save), mine: mineMsg, once: false };
      const src = mediaUrls[m.id] || null;
      const guard = (fn) => () => { if (mineMsg || legacy || hellooWatchWarned(meId)) { fn(); return; } setWatchAsk({ go: fn }); };
      const base = { id: m.id, kind: m.kind, at: m.at, mine: mineMsg, fx: m.fx || "" };
      if (m.kind === "voice") return Object.assign(base, { seconds: (m.voice && m.voice.seconds) || 0, playing: voicePlay.id === m.id, onOpen: () => playVoice(m.id) });
      if (m.kind === "video") return Object.assign(base, { seconds: (m.video && m.video.seconds) || 0, busy: snapBusy === m.id, onOpen: guard(() => openSnap(m, meta, src)) });
      return Object.assign(base, { src, onOpen: src ? guard(() => { setPhotoMeta(meta); setPhotoView(src); }) : undefined });
    }) } : null;
    const status = !iBlocked && pres ? (pres.online ? "" : hellooLastSeenText(pres.lastSeenAt)) : "";
    const tog = together[person.accountId] || null;
    const allowed = allowedIds.has(person.accountId);
    if (watchAsk) return shell(<><HellooScreen style={{ background: HT.chatBg || HT.wash }} /><HellooWatchWarning me={me} onClose={() => setWatchAsk(null)} onAgree={() => { const go = watchAsk.go; hellooWatchAgree(meId); setWatchAsk(null); go(); }} /></>);
    return shell(<HellooContactScreen media={person.handle ? null : mediaState} mediaFilter={mediaFilter} onMediaFilter={setMediaFilter} shop={person.handle ? (shopCards[person.gloobalId] || null) : null} onMenu={person.handle && !iBlocked ? () => { setScreen(null); openMenu(person); } : undefined} person={Object.assign({}, person, { id: person.gloobalId, online: Boolean(!iBlocked && pres && pres.online) })} status={status} together={tog} currency={me.currency} shops={hellooIsBusiness(person) ? null : (personShops[person.accountId] || []).map((c) => { const sp = hellooPersonFrom(c, photos); return { person: Object.assign({}, sp, { handle: c.handle }), shop: shopCards[c.gloobalId] || null }; })} onShop={(sp) => openChatWith(sp.accountId, true)} reach={tog && tog.reachMode ? tog : null} reachBusy={reachBusy} onReach={hellooIsBusiness(person) || iBlocked ? undefined : (mode, price) => setPersonReach(person.accountId, mode, price)} onSaveReview={person.handle ? (stars, text) => GloobalApi.saveCreatorReview(person.gloobalId, { stars, text }).then(() => { loadShopCard(person); setToast("Thanks — your feedback is in"); }) : undefined} onBack={closeProfile} onMessage={() => setScreen(null)} onCall={!iBlocked ? () => startCall(person, false) : undefined} onVideo={!iBlocked ? () => startCall(person, true) : undefined} onPay={person.gloobalId ? () => { setScreen(null); setPay({ amount: "", note: "", busy: false, error: "" }); setSheet("pay"); } : undefined} groups={[
      [[HlRupee, "Reaches you free", allowed ? "Allowed" : (myReach && myReach.people.price ? `Pays ${hellooMoneyText(myReach.people.price, myReach.currency)}` : "Your price is free"), (on) => hellooApi.allow(person.accountId, on).then(() => { refreshMyReach(); setToast(on ? `${firstName} reaches you free` : `${firstName} pays your price again`); }).catch((err) => setToast(err.message)), false, HT.free, Boolean(allowed)], [muted ? HlBellOff : HlBell, "Notifications", muted ? "Muted" : "On for this chat", (on) => setPrefs(openId, { muted: !on }), false, T.accent, !muted], ...(person.accountId && person.accountId !== meId ? [[HlUserPlus, "Saved contact", "On all your profiles", (on) => saveContact(Object.assign({}, person, { saved: !on }), on), false, HT.free, contacts.some((c) => c.accountId === person.accountId && c.saved)]] : []), [HlWallet, "Payments between you", tog ? String(tog.money.toThem.n + tog.money.toMe.n) : "", () => window.open(HELLOO_GLOOBAL_SITE, "_blank", "noopener"), false, "#0B7A57"]],
      [[HlTrash, "Clear chat", "", () => { setScreen(null); setSheet("confirm-clear"); }, false, T.inkSoft], [HlBan, `Block ${firstName}`, iBlocked ? "Blocked" : "They can message you", (on) => setBlock(person, on), true, undefined, Boolean(iBlocked)]]
    ].map((rows, g) => (g === 0 && !hellooIsBusiness(person) ? rows.slice(1) : rows))} />);
  }

  // ── Data the screens and tabs share ─────────────────────────────
  const addSheet = <HellooSheet label="Add someone" onClose={() => setSheet(null)}><div style={{ fontSize: 16, fontWeight: 800, fontFamily: T.fontDisplay, color: T.ink, marginBottom: 4 }}>Add someone</div><div style={{ fontSize: 12.5, color: T.inkSoft, marginBottom: 12, lineHeight: 1.45 }}>Helloo never reads your phone book. People are here by GLOOBAL ID only.</div><HellooCard><HellooRow Icon={HlHash} title="Dial their GLOOBAL ID" value="12 symbols" first onPress={() => { setDial({ value: "", status: "", match: null }); setSheet("dial"); }} /><HellooRow Icon={HlScan} color="#0E7490" title="Scan their GLOOBAL QR" onPress={() => { setSheet(null); setScreen("scan"); }} /><HellooRow Icon={HlCopy} color="#EA580C" title="Paste an ID or link" onPress={async () => { try { const text = String(await navigator.clipboard.readText() || "").trim(); const parsed = typeof parseGloobalPayPayload === "function" ? parseGloobalPayPayload(text) : null; if (parsed && parsed.gloobalId) { setSheet(null); openChatWith(parsed.gloobalId, true); } else setToast("Nothing GLOOBAL on the clipboard"); } catch (e) { setToast("Long-press the dial box to paste instead"); } }} /></HellooCard>{contacts.length > 0 && <HellooSection title="People you've paid on GLOOBAL" hint="already here"><HellooCard>{contacts.slice(0, 8).map((p, i) => <button key={p.id} onClick={() => { setSheet(null); openChatWith(p.accountId, true); }} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", border: "none", borderTop: i ? `1px solid ${T.line}` : "none", background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><HellooAvatar person={p} size={40} /><span style={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 800, color: T.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{p.name}</span><HlChevron size={16} color={T.inkFaint} /></button>)}</HellooCard></HellooSection>}</HellooSheet>;
  const rows = (chatRows || []).map((c) => {
    const row = hellooChatRowFrom(c, photos);
    const pres = presence[c.person && c.person.accountId];
    if (pres && row.person) row.person.online = Boolean(pres.online);
    if (isBlocked(c.person && c.person.accountId) && row.person) row.person.online = false;
    else row.typing = Boolean(typing[c.id]);
    return row;
  });
  const q = query.trim().toLowerCase();
  // No chats until a name is typed; a private one only for its whole saved
  // name (hellooClient, hellooChatsFor).
  const shownRows = hellooChatsFor(rows, query, privateLocked);
  // What is new, as a NUMBER — and never counting a private chat, which
  // makes no sign of any kind until it is opened.
  // A business's paid message is shown on Home as a card (hellooHomeCards);
  // the count below it is for everything else.
  const paidCards = hellooHomeCards(rows);
  const onCard = new Set(paidCards.map((c) => c.id));
  const unread = rows.reduce((n, c) => n + (c.private ? 0 : (c.unread || 0)), 0);
  const unreadOwn = rows.reduce((n, c) => n + (c.private || onCard.has(c.id) ? 0 : (c.unread || 0)), 0);
  const unreadChats = rows.filter((c) => !c.private && !onCard.has(c.id) && c.unread).length;
  // A call on a chat you keep private is left out (the server leaves it
  // out too); a call on the everyday chat shows like anyone's.
  const privateChatIds = new Set((chatRows || []).filter((c) => c.private).map((c) => c.id));
  const callsAll = (callLog || []).filter((c) => !(c.chatId && privateChatIds.has(c.chatId))).map((c) => hellooCallFrom(c, photos));
  // Missed calls not looked at yet (it was "any missed call in 24 hours",
  // which kept the dot on for a day after the person had seen it).
  const missedCount = hellooMissedUnseen(callsAll, callsSeenAt);
  iconCount.current = unread + missedCount;
  const banner = !online ? <div data-testid="helloo-offline-banner" style={{ marginBottom: 10, padding: "8px 14px", borderRadius: 16, background: T.surfaceSunk, color: T.inkSoft, fontSize: 12, fontWeight: 700 }}>No internet · chats saved on this phone. What you write sends by itself when you're back online.</div>
    : loadError
    ? <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, padding: "10px 14px", borderRadius: 16, background: T.surfaceSunk, color: T.inkSoft, fontSize: 12.5, fontWeight: 700 }}><HlRetry size={14} /><span style={{ flex: 1 }}>{loadError}</span><button onClick={refreshChats} style={{ border: "none", background: "none", color: T.accent, fontWeight: 800, cursor: "pointer", fontFamily: T.fontBody }}>Retry</button></div>
    : live === "offline" && chatRows !== null ? <div style={{ marginBottom: 10, padding: "8px 14px", borderRadius: 16, background: T.surfaceSunk, color: T.inkSoft, fontSize: 12, fontWeight: 700 }}>Reconnecting… new messages will arrive in a moment</div> : null;
  // Something new on another side: say so, with the way over.
  const otherFresh = hellooFaceNow.as ? (faces || []).filter((f) => f.as !== hellooFaceNow.as && f.fresh > 0) : [];
  const faceBanner = otherFresh.map((f) => <button key={f.as} data-testid="helloo-face-banner" onClick={() => switchFace(f.as)} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 8, marginBottom: 10, padding: "10px 14px", borderRadius: 16, border: "none", background: T.accentSoft, color: T.ink, fontSize: 12.5, fontWeight: 700, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}>{f.kind === "shop" ? <HlStore size={15} color={T.accent} /> : <HlUser size={15} color={T.accent} />}<span style={{ flex: 1, minWidth: 0, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{f.kind === "shop" ? f.name : "Personal"} · {f.fresh} new</span><span style={{ color: T.accent, fontWeight: 800 }}>Switch</span></button>);
  const faceSheets = <>{sheet === "biz" && activeFace && activeFace.kind === "shop" && <HellooBusinessChat shop={activeFace} onClose={() => setSheet(null)} onToast={setToast} />}{sheet && sheet.bizTeam && <HellooBusinessChat teamShop={sheet.bizTeam} onClose={() => setSheet(null)} onToast={setToast} />}{sheet === "face-card" && faces && faces.length > 1 && <HellooFaceCard faces={faces} current={hellooFaceNow.as} photos={photos} onClose={() => setSheet(null)} onProfile={(f) => { if (f.as === hellooFaceNow.as) { setSheet(null); setScreen("me"); } else { try { sessionStorage.setItem("helloo.openMe", "1"); } catch (e) { /* private window */ } switchFace(f.as); } }} onPick={(f) => { if (f.as === hellooFaceNow.as) setSheet(null); else switchFace(f.as); }} />}{sheet === "face" && faces && faces.length > 1 && <HellooFaceSheet faces={faces} current={hellooFaceNow.as} onClose={() => setSheet(null)} onPick={(f) => { if (f.as === hellooFaceNow.as) setSheet(null); else switchFace(f.as); }} />}{sheet === "shop-calls" && activeFace && activeFace.kind === "shop" && <HellooShopCallsSheet calls={activeFace.calls} shopName={activeFace.name} onClose={() => setSheet(null)} onSave={async (calls) => { try { await hellooApi.saveCalls(Object.assign({}, calls, { tz: -new Date().getTimezoneOffset() })); await refreshFaces(); setSheet(null); setToast(calls.mode === "off" ? "Calls off · people message the shop" : calls.mode === "hours" ? `Calls ${calls.from}–${calls.to}` : "Calls on at any time"); } catch (err) { setToast(err.message); } }} />}</>;
  const contactPick = (p) => openChatWith(p.accountId);
  const empty = chatRows === null
    ? <HellooCard style={{ padding: "22px 16px", textAlign: "center", fontSize: 13, color: T.inkFaint, fontWeight: 700 }}>Loading your chats…</HellooCard>
    // Typed, and nothing found: say nothing. "No chat matches" for a near
    // miss and silence for the rest would tell a guesser which is which.
    : q ? null
    : rows.length ? <>{rows.filter((c) => c.released && new Date(c.released.expiresAt).getTime() > Date.now()).map((c) => <button key={"rel" + c.id} data-testid="helloo-released-card" onClick={() => { setRelease({ chatId: c.id, pin: "", busy: false, error: "", mode: "take" }); setSheet("release"); }} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, marginBottom: 10, padding: "14px 16px", borderRadius: 18, border: `1px dashed ${T.accent}`, background: T.accentSoft, cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><span style={{ width: 40, height: 40, borderRadius: "50%", background: T.accent, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}><HlLock size={18} color="#fff" /></span><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14.5, fontWeight: 800, color: T.ink }}>A private chat was released for you</span><span style={{ display: "block", fontSize: 12, color: T.inkSoft, marginTop: 2 }}>Open it with your PIN within {Math.max(1, Math.ceil((new Date(c.released.expiresAt).getTime() - Date.now()) / 60000))} min</span></span><HlChevron size={18} color={T.accent} /></button>)}<HellooCard style={{ padding: "20px 16px", textAlign: "center" }}><div data-testid="helloo-home-count" style={{ fontSize: 15, fontWeight: 800, color: T.ink, fontFamily: T.fontDisplay }}>{unreadOwn > 0 ? `${unreadOwn} new ${unreadOwn === 1 ? "message" : "messages"}${unreadChats > 1 ? ` in ${unreadChats} chats` : ""}` : paidCards.length ? "Nothing else new" : "Nothing new"}</div><div style={{ fontSize: 12.5, color: T.inkSoft, marginTop: 5, lineHeight: 1.5 }}>{unreadOwn ? "Tap the search bar to see who they are from." : "Your chats stay off this screen. Type a name above to open one."}</div></HellooCard></>
    : <><HellooCard style={{ padding: "18px 16px" }}><div style={{ fontSize: 16, fontWeight: 800, color: T.ink, fontFamily: T.fontDisplay }}>No chats yet</div><div style={{ fontSize: 13, color: T.inkSoft, marginTop: 4, lineHeight: 1.45 }}>{contacts.length ? "Start with someone you have paid on GLOOBAL, or dial any GLOOBAL ID." : "Dial a GLOOBAL ID or scan someone's GLOOBAL QR to start."}</div><div style={{ display: "flex", gap: 8, marginTop: 12 }}><HellooSecondary Icon={HlHash} onClick={() => { setDial({ value: "", status: "", match: null }); setSheet("dial"); }}>Dial an ID</HellooSecondary><HellooSecondary Icon={HlScan} onClick={() => setScreen("scan")}>Scan</HellooSecondary></div></HellooCard>{contacts.length > 0 && <HellooSection title="People you've paid" hint="free to message"><HellooCard>{contacts.slice(0, 12).map((p, i) => <button key={p.id} onClick={() => contactPick(p)} className="v2-tap" style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", border: "none", borderTop: i ? `1px solid ${T.line}` : "none", background: "none", cursor: "pointer", textAlign: "left", fontFamily: T.fontBody }}><HellooAvatar person={p} size={42} /><span style={{ flex: 1, minWidth: 0 }}><span style={{ display: "block", fontSize: 14.5, fontWeight: 800, color: T.ink }}>{p.name}</span><span style={{ display: "block", fontSize: 12, color: T.inkSoft, marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.lastPaid}</span></span><HlChat size={18} color={T.accent} /></button>)}</HellooCard></HellooSection>}</>;

  const reachValue = !myReach ? "" : (myReach.people.closed && myReach.business.closed) ? "Requests only" : [myReach.people, myReach.business].map((g) => (g.closed ? "Requests only" : g.price ? hellooMoneyText(g.price, myReach.currency) : "Free")).join(" · ");
  const isIos = typeof navigator !== "undefined" && /iphone|ipad|ipod/i.test(navigator.userAgent);
  const meRows = ((faces || []).length > 1 ? [[HlUsers, "Using Helloo as", activeFace ? (activeFace.kind === "shop" ? activeFace.name : "Personal") : "Choose", "#7C3AED"]] : []).concat(activeFace && activeFace.kind === "shop" ? [[HlBriefcase, "Business chat", "Set up", "#0E7490"], [HlPhone, "Shop calls", hellooCallsText(activeFace.calls), HT.free], [HlUser, "On my personal profile", activeFace.show ? "Shown" : "Not shown", "#7C3AED"]] : []).concat([
    [HlRupee, "Who can reach me", reachValue, HT.free],
    [HlShield, "Privacy", !myReach ? "" : myReach.hideLastSeen ? "Online status hidden" : "Online status shown", "#2563EB"],
    [HlBell, "Notifications", push === "on" ? "On" : push === "blocked" ? "Blocked" : push === "unsupported" ? "Not on this browser" : "Off", "#EA580C"],
    [HlPalette, "Colours", "", "#9333EA"],
    [HlBan, "Blocked people", blocked ? String(blocked.length) : "", "#DC2626"]
  ]).concat(activeFace && activeFace.kind === "shop" ? [] : [[HlSchoolCap, "GLOOBAL School", "Question Centre for your children", "#16A34A"]]).concat(activeFace && activeFace.kind === "shop" ? [] : bizTeams.map((x) => [HlBriefcase, bizTeams.length === 1 ? "Shop inbox" : `Shop inbox · ${x.name}`, bizTeams.length === 1 ? x.name : "", "#D97706"])).concat(!standalone && (installEvent || isIos) ? [[HlDownload, "Install Helloo", "Home screen app", "#2563EB"]] : []);
  const onMeRow = (title) => {
    if (title === "Shop inbox" || title.indexOf("Shop inbox · ") === 0) { const s = bizTeams.length === 1 ? bizTeams[0] : bizTeams.find((x) => title === `Shop inbox · ${x.name}`); if (s) setSheet({ bizTeam: s }); return; }
    if (title === "Using Helloo as") { refreshFaces(); setSheet("face-card"); return; }
    if (title === "Business chat") { setSheet("biz"); return; }
    if (title === "Shop calls") { setSheet("shop-calls"); return; }
    if (title === "On my personal profile") {
      const show = !activeFace.show;
      hellooApi.saveShow(show).then(() => { refreshFaces(); setToast(show ? `${activeFace.name} now shows on your personal profile` : `${activeFace.name} no longer shows on your personal profile`); }).catch((err) => setToast(err.message || "Couldn't change that."));
      return;
    }
    if (title === "Install Helloo") {
      if (installEvent) { installEvent.prompt(); installEvent.userChoice.then(() => setInstallEvent(null)).catch(() => {}); }
      else setToast("Tap Share, then Add to Home Screen");
      return;
    }
    if (title === "Who can reach me") { earningsFromMe.current = false; refreshMyReach(); setScreen("reach"); return; }
    if (title === "Privacy") { refreshMyReach(); setSheet("privacy"); return; }
    if (title === "GLOOBAL School") { setSchoolCode(""); setScreen("school"); return; }
    if (title === "Colours") setScreen("theme");
    else if (title === "Blocked people") { refreshBlocked(); setScreen("blocked"); }
    else if (title === "Notifications") setSheet("notifications");
  };
  const shareHelloo = async () => {
    const url = typeof buildGloobalPayUrl === "function" ? buildGloobalPayUrl(me.gloobalId, "person") : HELLOO_SITE;
    try {
      if (navigator.share) await navigator.share({ title: "Helloo", text: `Message me on Helloo with my GLOOBAL ID`, url: HELLOO_SITE });
      else { await navigator.clipboard.writeText(HELLOO_SITE); setToast("Link copied"); }
    } catch (e) { /* closed */ }
    return url;
  };


  // ── Full screens ─────────────────────────────────────────────────────
  if (screen === "theme") return shell(<HellooThemeScreen current={themeKey} onPick={pickTheme} onBack={() => setScreen(null)} />);
  if (screen === "qr") {
    const shareQr = async (value) => {
      try {
        if (navigator.share) await navigator.share({ title: "Message me on Helloo", text: `Message ${me.name} on Helloo`, url: value });
        else { await navigator.clipboard.writeText(value); setToast("Link copied"); }
      } catch (e) { /* closed the share sheet */ }
    };
    const saveQr = async (value) => {
      try {
        const blob = await gloobalQrToPngBlob(value, {});
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "helloo-qr.png";
        a.click();
      } catch (e) { setToast("Could not save the code"); }
    };
    return shell(<HellooMyQrScreen me={me} onBack={() => setScreen(null)} onSave={saveQr} onShare={shareQr} />);
  }
  if (screen === "scan") {
    // GLOOBAL's own scan screen, the very same one (GloobalScanScreen):
    // GLOOBAL QR over the camera, torch, zoom, a picture from the gallery,
    // the camera permission step. A code opens that person's chat here;
    // the big button under the camera dials instead of sending money.
    return shell(<GloobalScanScreen onBack={() => setScreen(null)} onDetected={onScanned} galleryRef={scanFileRef} onGalleryFile={onScanFile} bottom={(overVideo) => <ScanSendButton overVideo={overVideo} label="Find someone" icon={<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>} onClick={() => setScreen("find")} />} />);
  }
  // ── FIND SOMEONE (24 Dec 2026) ────────────────────────────────────────
  // Under the scanner's camera. It opened the dial pad, which only dials;
  // the founder: "it should ask for details like ID and mobile — use our
  // GLOOBAL search bar … and no need for the Coverage icon". So: GLOOBAL's
  // home search bar (QuickPayBar), pad open, no globe, by ID, mobile or a
  // shop's name; the people you talk to come up as you type; finding
  // someone opens their chat, not Send.
  if (screen === "find" && typeof QuickPayBar === "function") {
    const seen = new Set();
    const people = [];
    for (const p of [...(contacts || []), ...(chatRows || []).map((c) => c && c.person)]) {
      if (!p || !p.gloobalId || p.gloobalId === user.symbolId || seen.has(p.gloobalId)) continue;
      seen.add(p.gloobalId);
      const c = typeof ALL_COUNTRIES === "object" && p.countryIso ? ALL_COUNTRIES.find((x) => x.iso === p.countryIso) : null;
      // By GLOOBAL ID only: a Helloo handle is not a GLOOBAL shop name.
      people.push({ key: p.gloobalId, gloobalId: p.gloobalId, name: p.name || p.gloobalId, handle: "", flag: (c && c.flag) || "" });
    }
    return shell(<HellooScreen><div style={{ position: "relative", zIndex: 4 }}><HellooTop left={<NavBackButton onClick={() => setScreen("scan")} />} title="Find someone" subtitle="GLOOBAL ID, mobile number or shop name" /></div><div data-testid="helloo-find" style={{ position: "relative", zIndex: 3, display: "flex", padding: "4px 16px 12px" }}><QuickPayBar
      myGloobalId={user.symbolId}
      dialCode={dialCode}
      countryIso={(homeCountry && homeCountry.iso) || ""}
      startOpen
      paidBefore={people}
      // Message and Pay, both, on every row and on whoever Find finds
      // (24 Dec 2026, the founder: "keep message and pay both"). Pay opens
      // their chat with Pay ready, as a scanned pay code does.
      words={{ find: "Find", known: "People you talk to", act: "Pay", box: "Find someone by GLOOBAL ID, mobile number or shop name" }}
      // Find closes first, then the chat (or Pay) opens: done in one step,
      // the Back history Helloo keeps in step with its layers took the
      // newly opened Pay away again.
      onMessage={(p) => { setScreen(null); setTimeout(() => openChatWith(p.gloobalId), 350); }}
      onPayPerson={(payee) => { setScreen(null); setTimeout(() => payGloobalId(payee.gloobalId), 350); }}
      onPayCreator={({ creator }) => { setScreen(null); setTimeout(() => payGloobalId(creator.symbolId), 350); }}
    /></div></HellooScreen>);
  }

  if (screen === "reach" && myReach) {
    const prices = { people: { price: myReach.people.price, blocked: myReach.people.closed }, business: { price: myReach.business.price, blocked: myReach.business.closed }, calls: { price: (myReach.calls && myReach.calls.price) || 0 } };
    const m = myReach.month || {};
    return shell(<HellooReachScreen me={me} currency={myReach.currency} prices={prices} onChange={(next) => saveReach({ people: { price: next.people.price, closed: next.people.blocked }, business: { price: next.business.price, closed: next.business.blocked }, calls: { price: next.calls ? next.calls.price : 0 } })} earnings={{ monthText: hellooMoneyText((m.earned || 0) - (m.gaveBack || 0), myReach.currency), turnedAway: String(m.turnedAway || 0) }} allowed={(myReach.allowed || []).map((c) => hellooPersonFrom(c, photos))} onRemoveAllowed={(p) => hellooApi.allow(p.accountId, false).then(() => { refreshMyReach(); setToast(`${p.name.split(" ")[0]} pays your price again`); }).catch((err) => setToast(err.message))} onEarnings={() => openEarnings("")} onBack={() => setScreen(null)} />);
  }
  if (screen === "earnings") {
    const mt = (v) => hellooMoneyText(v, earnings && earnings.currency).replace(/\.00(?=\D|$)/g, "");
    const moneyData = earnings ? { mt, reachNet: earnings.total - earnings.gaveBack, reachRows: earnings.rows.map((r) => ({ person: hellooPersonFrom(r.person, photos), amount: r.amount, messages: r.messages, gaveBack: r.gaveBack || 0, last: r.last })), watched: earnings.watched || { total: 0, rows: [] }, spent: earnings.spent || { total: 0, bought: 0, rows: [] } } : null;
    return shell(<HellooMyMoneyScreen me={me} data={moneyData} loading={!earnings} month={monthLabel(earningsMonth)} onPrevMonth={() => stepMonth(-1)} onNextMonth={() => stepMonth(1)} hasNext={Boolean(earningsMonth)} onOpenPerson={(r) => r.person && r.person.accountId && openChatWith(r.person.accountId)} onOpenBoost={(r) => { setScreen(null); setTab("social"); setSocialOpenPost(`boost:${r.post}`); }} onBack={() => setScreen(earningsFromMe.current ? "me" : "reach")} />);
  }
  if (screen === "school") return shell(<HellooSchoolScreen startCode={schoolCode} onToast={setToast} onBack={() => { setSchoolCode(""); setScreen(null); }} />);
  if (screen === "apps") return shell(<HellooAppsScreen inbox={appsInbox} onOpenApp={(id) => setScreen(`app:${id}`)} onBack={() => setScreen(null)} />);
  if (typeof screen === "string" && screen.startsWith("app:")) return shell(<HellooAppThreadScreen clientId={screen.slice(4)} onBack={() => { refreshApps(); setScreen("apps"); }} onToast={setToast} onChanged={refreshApps} />);
  if (screen === "requests") {
    const reqs = asks.map((a) => ({ id: a.id, person: Object.assign(hellooPersonFrom(a.person, photos), { business: Boolean(a.person.handle) }), kind: a.kind, text: a.text, when: hellooWhen(a.at) }));
    return shell(<HellooRequestsScreen me={me} requests={reqs} onAllow={(r) => answerAsk(r, "allow")} onDecline={(r) => answerAsk(r, "decline")} onPaid={(r, price) => answerAsk(r, "paid", price)} currency={(myReach && myReach.currency) || (me && me.currency)} onBack={() => setScreen(null)} />);
  }
  if (screen === "me") {
    return shell(<><HellooMeScreen me={me} earned={myReach && myReach.month ? { text: hellooMoneyText((myReach.month.earned || 0) - (myReach.month.gaveBack || 0) + (myReach.month.watched || 0), myReach.currency), sub: [myReach.month.payers ? `${myReach.month.payers} paid to reach you` : "", myReach.month.watched ? `${hellooMoneyText(myReach.month.watched, myReach.currency)} for watching` : ""].filter(Boolean).join(" · ") || "Reach, ads and boosts · tap for Earned and Spent" } : null} onEarned={() => { earningsFromMe.current = true; openEarnings(""); }} onHelp={() => window.open(HELLOO_GLOOBAL_SITE, "_blank", "noopener")} stats={{ text: `${contacts.length} ${contacts.length === 1 ? "person" : "people"} from GLOOBAL · ${rows.length} ${rows.length === 1 ? "chat" : "chats"} · no fees` }} rows={meRows} onRow={onMeRow} onQr={() => setScreen("qr")} onCopy={async () => { try { await navigator.clipboard.writeText(me.gloobalId); setToast("GLOOBAL ID copied"); } catch (e) { setToast("Could not copy"); } }} onShare={shareHelloo} onOpenGloobal={() => window.open(HELLOO_GLOOBAL_SITE, "_blank", "noopener")} onSignOut={() => signOut("Signed out")} onBack={() => setScreen(null)} />{faceSheets}{sheet === "privacy" && <HellooSheet title="Privacy" onClose={() => setSheet(null)}><HellooPrivacyPanel picture={myReach && myReach.picture} me={me} disabled={!myReach} onPicture={setPicture} online={myReach ? !myReach.hideLastSeen : null} onOnline={(show) => setHideLastSeen(!show)} /><div style={{ marginTop: 14, borderRadius: 18, overflow: "hidden", background: HT.cardBg || T.surface, boxShadow: HT.cardShadow ?? T.shadowCard }}><GloobalPinShuffleRow style={{ borderTop: "none" }} symbolId={user && user.symbolId} /></div></HellooSheet>}{sheet === "notifications" && <HellooSheet title="Notifications" onClose={() => setSheet(null)}><HellooNotificationsPanel push={push} onTurnOn={turnOnPush} showText={myReach ? myReach.pushText !== false : null} onShowText={setPushText} /></HellooSheet>}</>);
  }
  if (screen === "bazaar") {
    return shell(<HellooBazaarScreen query={bazaarQ} onQuery={setBazaarQ} countryIso={user && user.countryIso} ownerKey={user && user.symbolId} onOpen={openBazaarShop} onToast={setToast} onBack={() => setScreen(null)} onEarn={() => { setScreen(null); setTab("earn"); }} onUsedChat={(person) => openChatWith(person.gloobalId, false, false, "self")} onUsedPay={(seller, amount, item) => { Promise.resolve(openChatWith(seller.gloobalId, false, false, "self")).then(() => { setPay({ amount: String(amount), note: String((item && item.title) || "").slice(0, 60), busy: false, error: "" }); setSheet("pay"); }).catch(() => {}); }} />);
  }
  // For Contacts and the i on a call in Recents.
  // Names you saved for people (a chat's saved name). A private chat's name
  // is never shown here: it opens only when its whole name is typed.
  // The everyday chat with someone, never a private one: saving their
  // name from Contacts must not even hint that a private chat exists.
  const chatOf = (accountId) => (chatRows || []).find((c) => c.person && c.person.accountId === accountId && !c.group && !c.private);
  const savedNames = {};
  for (const c of chatRows || []) if (c.person && c.person.accountId && c.savedName && !c.private) savedNames[c.person.accountId] = c.savedName;
  const saveContactName = async (p) => {
    let chat = chatOf(p.accountId);
    try {
      if (!chat) { const r = await hellooApi.open(p.accountId); chat = r && r.chat; if (chat) setChatRows((rowsNow) => [chat, ...(rowsNow || []).filter((c) => c.id !== chat.id)]); }
      if (!chat) { setToast("Couldn't open them right now"); return; }
      openNameEdit(chat); setSheet("savename");
    } catch (err) { setToast((err && err.message) || "Couldn't open them right now"); }
  };
  if (screen === "group-new" && groupNew) {
    return shell(<HellooGroupNewScreen kind={groupNew.kind} people={contacts} busy={groupNew.busy} error={groupNew.error} onFind={findForGroup} onBack={() => { setGroupNew(null); setScreen(null); }} onDone={makeGroup} />);
  }
  if (screen === "contacts") {
    const withPresence = contacts.map((p) => { const pr = presence[p.accountId]; return pr ? Object.assign({}, p, { online: Boolean(pr.online) }) : p; });
    return shell(<><HellooContactsScreen me={me} contacts={withPresence} saved={savedNames} onSaveName={saveContactName} onSaveToggle={(p) => saveContact(p, !p.saved)} query={contactQuery} onQuery={setContactQuery} onOpen={(p) => openChatWith(p.accountId, true, true)} onMessage={(p) => openChatWith(p.accountId, false, true)} onCall={(p) => startCall(p, false)} onVideo={(p) => startCall(p, true)} onRemove={(p) => { const name = p.handle || (p.name || "").split(" ")[0]; hellooApi.hideContact(p.accountId, true).then(() => { refreshContacts(); setToast(`${name} is out of your contacts · back if you pay or chat again`); }).catch((err) => setToast(err.message || "Couldn't remove them.")); }} onAdd={() => setSheet("add")} onBack={() => setScreen(null)} autoFocus />{sheet === "add" && addSheet}{sheet === "savename" && nameSheet}</>);
  }
  if (screen === "blocked") {
    return shell(<HellooScreen><HellooTop left={<NavBackButton onClick={() => setScreen(null)} />} title="Blocked people" subtitle="They can't message you or see when you're online" /><div style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "0 16px 30px" }}>{blocked === null ? <HellooCard style={{ padding: 18, textAlign: "center", color: T.inkFaint, fontWeight: 700, fontSize: 13 }}>Loading…</HellooCard> : blocked.length === 0 ? <HellooCard style={{ padding: 18, textAlign: "center", color: T.inkSoft, fontSize: 13 }}>You haven't blocked anyone.</HellooCard> : <HellooCard>{blocked.map((card, i) => { const p = hellooPersonFrom(card, photos); return <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 14px", borderTop: i ? `1px solid ${T.line}` : "none" }}><HellooAvatar person={p} size={42} /><span style={{ flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 800, color: T.ink }}>{p.name}</span><button onClick={() => setBlock(p, false)} className="v2-tap" style={{ border: "none", borderRadius: 999, background: T.accentSoft, color: T.accent, fontWeight: 800, fontSize: 12.5, padding: "7px 13px", cursor: "pointer", fontFamily: T.fontBody }}>Unblock</button></div>; })}</HellooCard>}</div></HellooScreen>);
  }

  // ── Tabs ─────────────────────────────────────────────────────────────
  return shell(<div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column" }}><div data-testid="helloo-tab-swipe" onTouchStart={tabSwipe.props.onTouchStart} onTouchMove={tabSwipe.props.onTouchMove} onTouchEnd={tabSwipe.props.onTouchEnd} onTouchCancel={tabSwipe.props.onTouchCancel} style={{ flex: 1, minHeight: 0, position: "relative", transform: tabSwipe.dx ? `translateX(${tabSwipe.dx}px)` : "none", transition: tabSwipe.dx ? "none" : "transform 0.2s ease" }}>
    {tab === "chats" && <HellooChatsScreen unreadChats={rows.filter((c) => c.unread > 0 && !c.private)} onBazaar={() => setScreen("bazaar")} paidCards={paidCards} me={me} chats={shownRows} query={query} onSearch={setQuery} filter={filter} onFilter={setFilter} onOpen={(c) => openChat(c.id)} onHold={(c) => setHeldChat(c)} onStart={() => setSheet("start")} onScan={() => setScreen("scan")} onMore={() => setSheet("more")} onMe={openMeOrFaces} onContacts={() => { setContactQuery(""); refreshContacts(); setScreen("contacts"); }} onAdd={() => setSheet("add")} banner={<>{showPushAsk ? <HellooPushAsk state={push} onTurnOn={turnOnPush} onLater={pushAskLater} /> : null}<HellooAppsRow inbox={appsInbox} onOpen={() => { refreshApps(); setScreen("apps"); }} />{groupInvites.length ? <div data-testid="helloo-group-invites">{groupInvites.map((inv) => <HellooGroupInviteCard key={inv.chatId} invite={inv} busy={inviteBusy === inv.chatId} onJoin={() => joinGroup(inv)} onDecline={() => declineGroup(inv)} />)}</div> : null}{faceBanner}{banner}</>} empty={empty} requests={asks.map((a) => ({ id: a.id, person: hellooPersonFrom(a.person, photos), text: a.text }))} onRequests={() => { refreshAsks(); setScreen("requests"); }} />}
    {heldChat && <HellooChatActions chat={heldChat} onClose={() => setHeldChat(null)} items={[
      hellooIsBusiness(heldChat.person)
        ? [HlHomeIcon, "Show on home", false, (on) => setPrefs(heldChat.id, { offHome: !on }), !((chatRows || []).find((c) => c.id === heldChat.id) || heldChat).offHome, "Its paid messages"]
        : [HlPencil, heldChat.private ? "Private chat · change name" : "Name this chat · make private", false, () => { const c = heldChat; setHeldChat(null); openNameEdit(c); }],
      [HlPinIcon, "Pinned to top", false, (on) => setPrefs(heldChat.id, { pinned: on }), Boolean(((chatRows || []).find((c) => c.id === heldChat.id) || heldChat).pinned)],
      // Opens the chat with its colours picker over it, so a tap shows itself.
      [HlPalette, "Chat colours", false, () => { const c = heldChat; setHeldChat(null); openChat(c.id); setTimeout(() => setSheet("chat-theme"), 0); }],
      [((chatRows || []).find((c) => c.id === heldChat.id) || heldChat).muted ? HlBellOff : HlBell, "Notifications", false, (on) => setPrefs(heldChat.id, { muted: !on }), !((chatRows || []).find((c) => c.id === heldChat.id) || heldChat).muted, ((chatRows || []).find((c) => c.id === heldChat.id) || heldChat).muted ? "Muted" : "On for this chat"],
      heldChat.unread > 0 && [HlCheckCheck, "Mark as read", false, () => { markRead(heldChat.id); setHeldChat(null); }],
      [HlTrash, "Delete chat", true, () => { const id = heldChat.id; setHeldChat(null); setSheet({ confirmDelete: id }); }]
    ].filter(Boolean)} />}
    {sheet && sheet.confirmDelete && <HellooSheet label="Delete chat" onClose={() => setSheet(null)}><div style={{ fontSize: 15, fontWeight: 800, color: T.ink }}>Delete this chat?</div><div style={{ fontSize: 13, color: T.inkSoft, marginTop: 6, lineHeight: 1.45 }}>It leaves your list and its messages disappear for you. The other person keeps theirs. It comes back if they write again.</div><div style={{ display: "flex", gap: 10, marginTop: 16 }}><HellooSecondary onClick={() => setSheet(null)}>Cancel</HellooSecondary><HellooPrimary color={T.negative} onClick={() => { const id = sheet.confirmDelete; setSheet(null); clearChat(id, true); }}>Delete chat</HellooPrimary></div></HellooSheet>}
    {faceSheets}
    {sheet === "more" && <HellooSheet label="More" onClose={() => setSheet(null)}><HellooCard>{[
      unread > 0 && [HlCheckCheck, "Mark all as read", () => { rows.filter((c) => c.unread).forEach((c) => markRead(c.id)); setSheet(null); }],
      [HlSchoolCap, "GLOOBAL School · Question Centre", () => { setSheet(null); setSchoolCode(""); setScreen("school"); }],
      [HlUser, "Me · profile & settings", () => { setSheet(null); setScreen("me"); }],
      [HlBan, "Blocked people", () => { setSheet(null); refreshBlocked(); setScreen("blocked"); }],
      [HlPalette, "Colours", () => { setSheet(null); setScreen("theme"); }]
    ].filter(Boolean).map(([Icon, title, onPress], i) => <HellooRow key={title} Icon={Icon} title={title} first={i === 0} onPress={onPress} />)}</HellooCard></HellooSheet>}
    {tab === "social" && <HellooSocialHome onView={setSocialView} me={me} faces={faces} photos={photos} composeTick={socialCompose}
      chats={(chatRows || []).filter((c) => c.person && c.person.accountId && !c.private && !c.group).slice(0, 30).map((c) => ({ id: c.id, person: hellooPersonFrom(c.person, photos), savedName: c.savedName || "" }))}
      onSendPost={(chatId, post) => Promise.resolve(sendMessage(chatId, { kind: "post", postId: post.id, preview: { id: post.id, author: post.author.handle || post.author.name, caption: (post.caption || "").slice(0, 100), media: (post.media || [])[0] || null } }))}
      openPost={socialOpenPost} onPostOpened={() => setSocialOpenPost("")} openCollection={socialOpenShelf} onCollectionOpened={() => setSocialOpenShelf("")} onSendText={(chatId, text) => Promise.resolve(sendMessage(chatId, { kind: "text", text }))} onPhoto={(key, data) => setPhotos((ph) => Object.assign({}, ph, { [key]: data }))} onCards={askPhotos} onToast={setToast}
      onOpenChat={(card, draft) => openChatWith(card.gloobalId, false, false, card.side === "self" ? "self" : undefined, draft)}
      onCall={(card) => startCall(hellooPersonFrom(card, photos), false)}
      onTip={(card) => payGloobalId(card.gloobalId)}
      onShop={(card) => Promise.resolve(openChatWith(card.gloobalId)).then(() => openMenu({ gloobalId: card.gloobalId })).catch(() => {})}
      onShopItem={(tag) => { if (user && tag.shop === user.symbolId) { setToast("That is your own shop"); return; } Promise.resolve(openChatWith(tag.shop)).then(() => openMenu({ gloobalId: tag.shop }, tag.itemId)).catch(() => {}); }} />}
    {tab === "earn" && <HellooAdsHome me={me} photos={photos} onCards={askPhotos} onToast={setToast} onReceipt={openGloobalReceipt} />}
    {tab === "calls" && <HellooCallsHome me={me} calls={callsAll} newSince={callsNewSince} onContacts={() => { setContactQuery(""); refreshContacts(); setScreen("contacts"); }} filter={callFilter} onFilter={setCallFilter} when={callWhen} onWhen={setCallWhen} onCallBack={(c) => startCall(c.person, c.video)} onInfo={(c) => { setCallCard(c.person); setSheet("callcard"); const who = c.person && c.person.accountId; if (who && !hellooIsBusiness(c.person) && !personShops[who]) hellooApi.personShops(who).then((r) => { const list = r.shops || []; askPhotos(list); setPersonShops((all) => Object.assign({}, all, { [who]: list })); }).catch(() => {}); }} onOpenDial={() => { setDial({ value: "", status: "", match: null }); setSheet("dial"); }} onAdd={() => setSheet("add")} onSearch={() => { setContactQuery(""); refreshContacts(); setScreen("contacts"); }} onScan={() => setScreen("scan")} onMe={openMeOrFaces} />}
    {sheet === "dial" && <HellooDialSheet padTick={dialPadTick} onContacts={() => { setSheet(null); setContactQuery(""); refreshContacts(); setScreen("contacts"); }} contacts={contacts} saved={Boolean(dial.match && contacts.some((c) => c.accountId === dial.match.accountId && c.saved))} saving={dialSaving} onSave={() => { const m = dial.match; if (!m || dialSaving) return; setDialSaving(true); saveContact(m, true).then(() => setDialSaving(false)); }} onUnsave={() => { const m = dial.match; if (!m || dialSaving) return; setDialSaving(true); saveContact(m, false).then(() => setDialSaving(false)); }} dial={dial.value} onDial={(v) => setDial((d) => Object.assign({}, d, { value: v }))} match={dial.match} status={dial.status} mode={dial.mode === "id" ? "id" : "mobile"} onMode={(m) => setDial((d) => ({ value: "", phone: "", status: "", match: null, mode: m, country: d.country }))} phone={dial.phone || ""} onPhone={(v) => setDial((d) => Object.assign({}, d, { phone: v }))} dialCode={dialCode} dialCountry={dialCountry} onCountry={(c) => setDial((d) => Object.assign({}, d, { country: c, phone: "", status: "", match: null }))} onMessage={() => dial.match && openChatWith(dial.match.gloobalId, false, false, "self")} onCall={() => { if (dial.match) { setSheet(null); startCall(dial.match, false); } }} onVideo={() => { if (dial.match) { setSheet(null); startCall(dial.match, true); } }} onClose={() => setSheet(null)} />}
    {sheet === "add" && addSheet}
    {sheet === "release" && release && releaseSheet}
    {sheet === "savename" && nameSheet}
    {sheet === "callcard" && callCard ? (() => {
      // The i on a call: the contact card (Message · Call · Video, Shop for
      // a shop, Saved, Save name, Full profile), not the profile itself.
      const known = contacts.find((x) => x.accountId === callCard.accountId) || null;
      const base = Object.assign({}, callCard, known || {});
      const mine = savedNames[base.accountId] || base.savedName || "";
      const p = mine && mine !== base.name ? Object.assign({}, base, { name: mine, accountName: base.name, saved: true }) : Object.assign({}, base, { saved: Boolean(base.saved || mine) });
      const pr = presence[p.accountId]; if (pr) p.online = Boolean(pr.online);
      return <HellooContactCard p={p} onClose={() => { setSheet(null); setCallCard(null); }} onMessage={(x) => openChatWith(x.accountId, false, true)} onCall={(x) => startCall(x, false)} onVideo={(x) => startCall(x, true)} onShop={(x) => { Promise.resolve(openChatWith(x.accountId)).then(() => openMenu(x)).catch(() => {}); }} shops={(personShops[p.accountId] || []).map((c) => Object.assign({}, hellooPersonFrom(c, photos), { handle: c.handle }))} onOpenShop={(sp) => openChatWith(sp.accountId, true)} onOpen={(x) => openChatWith(x.accountId, true, true)} onSaveName={saveContactName} onSaveToggle={(x) => saveContact(x, !x.saved)} onRemove={known ? (x) => { const name = x.handle || (x.name || "").split(" ")[0]; hellooApi.hideContact(x.accountId, true).then(() => { refreshContacts(); setToast(`${name} is out of your contacts · back if you pay or chat again`); }).catch((err) => setToast(err.message || "Couldn't remove them.")); } : undefined} />;
    })() : null}
    {sheet === "start" && <HellooStartSheet suggested={contacts.slice(0, 8)} onPick={contactPick} onNewGroup={() => startGroup("group")} onNewAnnounce={() => startGroup("announce")} onPad={() => { setDial({ value: "", status: "", match: null }); setSheet("dial"); }} onScan={() => { setSheet(null); setScreen("scan"); }} onContacts={() => { setSheet(null); setContactQuery(""); refreshContacts(); setScreen("contacts"); }} onClose={() => setSheet(null)} />}
  </div>{tab === "social" && socialView === "explore" ? null : <HellooBottomBar social active={tab === "earn" ? "bazaar" : tab} onChange={(t) => { setTab(t); setSheet(null); }} badges={{ chats: unread, calls: missedCount }} onBazaar={() => setScreen("bazaar")} onScan={() => setScreen("scan")} plusIcon={tab === "calls" || sheet === "dial" ? "dial" : tab === "earn" ? "search" : "plus"} plusLabel={sheet === "dial" ? "Show the dial" : tab === "social" ? "New post" : tab === "calls" ? "Dial a GLOOBAL ID" : tab === "earn" ? "Search GLOOBAL बाज़ार" : "New chat or call"} onPlus={sheet === "dial" ? () => setDialPadTick((n) => n + 1) : tab === "social" ? () => setSocialCompose((n) => n + 1) : tab === "calls" ? () => { setDial({ value: "", status: "", match: null }); setSheet("dial"); } : tab === "earn" ? () => { setScreen("bazaar"); setTimeout(() => { const box = document.querySelector("[data-testid=helloo-bazaar-find]"); if (box) box.focus(); }, 150); } : () => setSheet("start")} />}</div>);
}
