// The founder (21 Dec 2026): "it sometimes skips the PIN". Helloo kept the
// last PIN for five minutes and paid the next message or call with it, no
// PIN pad shown. An account set to PIN is asked every time, so nothing may
// hold a PIN between payments.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const src = fs.readFileSync(new URL("../frontend/HellooApp.jsx", import.meta.url), "utf8");

test("no PIN is remembered between payments", () => {
  assert.doesNotMatch(src, /pinCache/, "a remembered PIN is back");
  assert.doesNotMatch(src, /pin[^\n]{0,80}Date\.now\(\)\s*-[^\n]{0,60}60e3/i, "a PIN with a time window is back");
});

test("a paid message and a paid call each ask for the PIN when none was typed", () => {
  assert.match(src, /const pinValue = pinGiven \|\| null;\s*if \(!pinValue\) \{ setReachPin\(gate\); return; \}/);
  assert.match(src, /const pinValue = pinGiven \|\| null;\s*if \(!pinValue\) \{ setCallGate\(/);
});
