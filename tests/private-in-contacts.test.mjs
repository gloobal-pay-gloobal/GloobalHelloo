// Someone you keep a private chat with stays in your contacts, and a call
// from them rings with their name (9 Dec 2026): the private chat has its
// own place on the server, so nothing else needs hiding them.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../frontend/HellooApp.jsx", import.meta.url), "utf8");

test("contacts are not filtered by private chats", () => {
  assert.match(app, /const contacts = useMemoH9\(\(\) => \(contactCards \|\| \[\]\)\.map\(/);
  assert.doesNotMatch(app, /privatePeople/);
});

test("the call history leaves out only calls on a private chat", () => {
  assert.match(app, /const callsAll = \(callLog \|\| \[\]\)\.filter\(\(c\) => !\(c\.chatId && privateChatIds\.has\(c\.chatId\)\)\)/);
});

test("saving a name from Contacts uses the everyday chat and never mentions a private one", () => {
  assert.match(app, /const chatOf = \(accountId\) => \(chatRows \|\| \[\]\)\.find\(\(c\) => [^\n]*&& !c\.private\);/);
  assert.doesNotMatch(app, /That chat is private/);
});
