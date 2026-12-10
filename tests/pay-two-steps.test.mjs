// Paying is two steps (10 Dec 2026): the amount and Pay first; only after
// Pay, "Pay with" and the location check, with the final Pay. Back returns
// to the amount.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../frontend/screens/Thread.jsx", import.meta.url), "utf8");
const sheet = src.slice(src.indexOf("function HellooPaySheet("), src.indexOf("\n}\n", src.indexOf("function HellooPaySheet(")));

test("step one shows no Pay with; its Pay opens step two", () => {
  assert.match(sheet, /\{mode === "send" && !twoStep \? funding : null\}/);
  assert.match(sheet, /onClick=\{twoStep \? \(\) => setChoosing\(true\) : onSend\}/);
});
test("step two: Pay with, the location check, the final Pay; back goes to the amount", () => {
  assert.match(sheet, /if \(twoStep && choosing\) \{\s*return <HellooSheet onClose=\{\(\) => setChoosing\(false\)\}/);
  assert.match(sheet, /\{funding\}/);
  assert.match(sheet, /\{blockPay \? null : <HellooPrimary disabled=\{!n \|\| busy\} onClick=\{onSend\}/);
});

test("My Choices is always on the Pay screen, like GLOOBAL's Send — even with none yet", () => {
  const ch = src.slice(src.indexOf("function HellooPayChoices("), src.indexOf("function HellooAttachSheet("));
  assert.doesNotMatch(ch, /if \(!mine\.length\) return null;/);
  assert.match(ch, /\{mine\.length \? "All" : "Make one"\}/);
  assert.match(ch, /<ChoicesScreen initialSide=/);
  assert.match(ch, /onPay=\{\(c\) => \{ if \(c\) onChoice\(c\.id\); setOpen\(false\); \}\}/);
});

const app = readFileSync(new URL("../frontend/HellooApp.jsx", import.meta.url), "utf8");
test("Pay with: the same four as GLOOBAL's Send, in its order", () => {
  const m = app.slice(app.indexOf("const hellooPayMethods"), app.indexOf("const payMethodName"));
  const labels = [...m.matchAll(/label: "([^"]+)"/g)].map((x) => x[1]);
  assert.deepEqual(labels, ["Gloobal Bank", "Gloobal Essentials", "Gloobal PayLater", "Local Banks"]);
  const gloobal = readFileSync(new URL("../../gloobalv3/frontend/screens/SendMoney/SendMoney.jsx", import.meta.url), "utf8");
  for (const k of ["gbank", "gessentials", "gpaylater", "local"]) assert.ok(gloobal.includes(`key: "${k}"`), `GLOOBAL still has ${k}`);
  assert.match(src, /<HellooPayMethodMark k=\{m\.key\} \/>/);
});
