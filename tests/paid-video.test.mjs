// Paying to watch a long video (10 Dec 2026): the maker sets a price when
// posting; a viewer sees the cost and what their balance covers, says yes
// once with their PIN, and pays once when they stop.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../frontend/screens/Social.jsx", import.meta.url), "utf8");

test("posting a long video carries its price and length", () => {
  assert.match(src, /\{kind === "video" \? <SocialPriceEditor value=\{price\} onChange=\{setPrice\} \/> : null\}/);
  assert.match(src, /kind === "video" \? \{ pay: socialPayFromEditor\(price\), duration \} : \{\}/);
  for (const m of ["free", "second", "once"]) assert.ok(src.includes(`social-price-mode-\${k}`) || src.includes(`["${m}",`), m);
});

test("a paid video never loads before the viewer may watch it", () => {
  assert.match(src, /\(watch\.state\.ok \? <SocialVideo /);
  assert.match(src, /video && post\.pay && post\.pay\.mode && post\.pay\.mode !== "free" && !post\.mine \? <button type="button" data-testid="social-priced-tile"/);
});

test("the PIN once, then one payment for the seconds actually played", () => {
  assert.match(src, /saw: q\.mode === "once" \? \{ price: q\.price \} : \{ perMinute: q\.perMinute \}/);
  assert.match(src, /if \(prev === null \|\| v\.paused\) return; const d = t - prev; if \(d > 0 && d < 1\.5\) onPlayed\(d\);/);
  assert.match(src, /socialApi\.watchStop\(w\.id, seconds\)/);
  assert.match(src, /useEffectH40\(\(\) => \{ if \(!active && watchRef\.current\) stop\(\); \}, \[active\]\);/);
});

test("the cost a viewer sees never passes the most", () => {
  const start = src.indexOf("function socialCostOf(");
  const f = new Function(`${src.slice(start, src.indexOf("\n}\n", start) + 3)}; return socialCostOf;`)();
  assert.equal(f(60, 6, 30), 6);
  assert.equal(f(3600, 6, 30), 30);
  assert.equal(f(10, 6, 0), 1);
});
