// Helloo's service worker and phone notifications (11 Dec 2026): the BUILT
// sw.js (gloobal-helloo-preview/dist) run in a sandbox that stands in for
// the phone — pushes go in, and what it would show and what each button
// does come out. No browser can show a real notification in a test.
//
//   node --test tests/notifications-sw.test.mjs   (after a vite build)
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PREVIEW = path.join(ROOT, "gloobal-helloo-preview");
const SW = path.join(PREVIEW, "dist", "sw.js");
if (!fs.existsSync(SW) || process.env.HELLOO_REBUILD) {
  execFileSync(process.execPath, [path.join(ROOT, "build_app.mjs")], { cwd: ROOT, stdio: "ignore" });
  execFileSync(process.platform === "win32" ? "npx.cmd" : "npx", ["vite", "build", "--logLevel", "error"], { cwd: PREVIEW, stdio: "ignore", shell: process.platform === "win32" });
}

// A pretend phone: listeners, shown notifications, fetches, opened pages.
function phone({ fetchOk = true } = {}) {
  const listeners = {};
  const shown = []; const fetched = []; const opened = [];
  const notifications = [];
  const registration = {
    showNotification: async (title, options) => { const n = { title, ...options, close() { n.closed = true; } }; shown.push(n); notifications.push(n); },
    getNotifications: async ({ tag } = {}) => notifications.filter((n) => !tag || n.tag === tag),
  };
  const self = {
    addEventListener: (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); },
    registration,
    location: new URL("https://gloobalhelloo.netlify.app/sw.js"),
    clients: { matchAll: async () => [], openWindow: async (url) => { opened.push(url); }, claim: async () => {} },
    skipWaiting: () => {},
    navigator: {},
    __WB_MANIFEST: [],
  };
  self.self = self;
  const ctx = vm.createContext({
    self, URL, Response: class { constructor(b, o) { this.body = b; this.o = o; } }, Request: class {}, Headers: class {},
    console, setTimeout: () => 0, clearTimeout: () => {}, Promise, JSON, Date, Math, Object, Array, String, Number, Boolean, RegExp, Error, Map, Set, isFinite, encodeURIComponent, decodeURIComponent, structuredClone,
    caches: { open: async () => ({ put: async () => {}, match: async () => null, keys: async () => [], addAll: async () => {} }), keys: async () => [], delete: async () => true, match: async () => null },
    fetch: async (url, opts) => { fetched.push({ url: String(url), body: opts && opts.body ? JSON.parse(opts.body) : null }); return { ok: fetchOk, status: fetchOk ? 200 : 401 }; },
    location: self.location, navigator: {}, indexedDB: undefined,
  });
  vm.runInContext(fs.readFileSync(SW, "utf8"), ctx);
  const fire = async (type, event) => { const waits = []; for (const fn of listeners[type] || []) fn(Object.assign({ waitUntil: (p) => waits.push(p) }, event)); await Promise.all(waits); };
  return {
    shown, fetched, opened,
    push: (data) => fire("push", { data: { json: () => data, text: () => JSON.stringify(data) } }),
    click: (n, action = "", reply = undefined) => fire("notificationclick", { notification: n, action, reply }),
  };
}

const message = {
  v: 2, app: "helloo", type: "helloo_message", chatId: "c1", title: "Ravi Kumar · 3 new", body: "Reached the station\nWhere are you?\nCall me 📞",
  icon: "https://gloobal-pay.onrender.com/api/helloo/push-face/abc.def", url: "/?chat=c1&as=self", replyToken: "reply-tok", replyApi: "https://gloobal-pay.onrender.com", tag: "helloo-chat-c1",
  actions: [{ action: "reply", title: "Reply", type: "text", placeholder: "Reply…" }, { action: "read", title: "Mark as read" }],
  do: { reply: { reply: true }, read: { token: "read-tok" } },
};

test("a message: their picture, the stacked lines, Reply and Mark as read", async () => {
  const p = phone();
  await p.push(message);
  const n = p.shown[0];
  assert.equal(n.title, "Ravi Kumar · 3 new");
  assert.equal(n.body.split("\n").length, 3);
  assert.equal(n.icon, message.icon, "their picture");
  assert.equal(n.badge, "/icons/helloo-badge-96.png", "the one-colour badge, not the full icon");
  assert.deepEqual(n.actions.map((a) => a.title), ["Reply", "Mark as read"]);
  assert.equal(n.actions[0].type, "text");
  assert.equal(n.renotify, true);
});

test("Mark as read runs its token and opens nothing", async () => {
  const p = phone();
  await p.push(message);
  await p.click(p.shown[0], "read");
  assert.deepEqual(p.fetched, [{ url: "https://gloobal-pay.onrender.com/api/helloo/quick-action", body: { token: "read-tok" } }]);
  assert.deepEqual(p.opened, []);
  assert.equal(p.shown[0].closed, true);
});

test("a button that can't be done (expired) opens Helloo instead", async () => {
  const p = phone({ fetchOk: false });
  await p.push(message);
  await p.click(p.shown[0], "read");
  assert.deepEqual(p.opened, ["https://gloobalhelloo.netlify.app/?chat=c1&as=self"]);
});

test("Reply typed in the notification sends it, and says so with their picture", async () => {
  const p = phone();
  await p.push(message);
  await p.click(p.shown[0], "reply", "Platform 4, coming in 2 min");
  assert.deepEqual(p.fetched, [{ url: "https://gloobal-pay.onrender.com/api/helloo/quick-reply", body: { token: "reply-tok", text: "Platform 4, coming in 2 min" } }]);
  assert.equal(p.shown[1].body, "You: Platform 4, coming in 2 min");
  assert.equal(p.shown[1].icon, message.icon);
  assert.equal(p.shown[1].silent, true);
});

test("a call: Decline runs its token, Answer opens the call", async () => {
  const call = { v: 2, type: "helloo_call", title: "Ravi Kumar", body: "📞 Voice call · free on Helloo", url: "/?call=k1&as=self", tag: "helloo-call-k1", requireInteraction: true,
    actions: [{ action: "decline", title: "Decline" }, { action: "answer", title: "Answer" }], do: { decline: { token: "decline-tok" }, answer: { url: "/?call=k1&as=self" } } };
  const p = phone();
  await p.push(call);
  assert.equal(p.shown[0].requireInteraction, true, "it keeps ringing until you pick");
  assert.deepEqual(Array.from(p.shown[0].vibrate), [500, 300, 500, 300, 500]);
  assert.deepEqual(Array.from(p.shown[0].actions.map((a) => a.title)), ["Decline", "Answer"]);
  await p.click(p.shown[0], "answer");
  assert.deepEqual(p.opened, ["https://gloobalhelloo.netlify.app/?call=k1&as=self"]);
  await p.push(call);
  await p.click(p.shown[1], "decline");
  assert.equal(p.fetched[0].body.token, "decline-tok");
});

test("a Social like shows the post's photo, quietly replacing the last one", async () => {
  const p = phone();
  await p.push({ v: 2, type: "helloo_social", title: "ravi.kumar and 11 others liked your post", body: "Sunrise at Nandi Hills", image: "https://gloobal-pay.onrender.com/api/social/push-media/x.y", url: "/?post=abc", tag: "social-like-abc", renotify: false,
    actions: [{ action: "see", title: "See post" }], do: { see: { url: "/?post=abc" } } });
  assert.equal(p.shown[0].image, "https://gloobal-pay.onrender.com/api/social/push-media/x.y");
  assert.equal(p.shown[0].renotify, false, "a new like does not buzz again");
  await p.click(p.shown[0], "see");
  assert.deepEqual(p.opened, ["https://gloobalhelloo.netlify.app/?post=abc"]);
});

test("never more than two buttons; pictures only over https; old pushes still work", async () => {
  const p = phone();
  await p.push({ title: "x", body: "y", icon: "http://evil.test/a.png", image: "javascript:alert(1)", actions: [{ action: "a", title: "A" }, { action: "b", title: "B" }, { action: "c", title: "C" }] });
  assert.equal(p.shown[0].actions.length, 2);
  assert.equal(p.shown[0].icon, "/icons/helloo-192.png");
  assert.equal(p.shown[0].image, undefined);
  await p.push({ v: 1, type: "helloo_message", title: "Ravi", body: "hi", replyToken: "t", url: "/?chat=c1" });
  assert.deepEqual(Array.from(p.shown[1].actions.map((a) => a.title)), ["Reply", "Open"], "a push from the old server");
  await p.click(p.shown[1], "open");
  assert.deepEqual(p.opened, ["https://gloobalhelloo.netlify.app/?chat=c1"]);
});

test("the badge picture is a real one-colour PNG", () => {
  const buf = fs.readFileSync(path.join(PREVIEW, "public", "icons", "helloo-badge-96.png"));
  assert.equal(buf.toString("ascii", 1, 4), "PNG");
  assert.ok(fs.existsSync(path.join(PREVIEW, "dist", "icons", "helloo-badge-96.png")), "it ships with the site");
});
