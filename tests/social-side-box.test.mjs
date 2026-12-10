// The post viewer's side icons sit together in one rounded box (9 Dec 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../frontend/screens/Social.jsx", import.meta.url), "utf8");
test("the side icons share one rounded, see-through box", () => {
  const line = src.split("\n").find((l) => l.includes('data-testid="social-viewer-side"'));
  assert.ok(line);
  assert.match(line, /borderRadius: 28/);
  assert.match(line, /background: "rgba\(0,0,0,0\.38\)"/);
  assert.match(line, /backdropFilter: "blur\(14px\)"/);
});

test("big numbers stay four characters or so, never rolling over", () => {
  const start = src.indexOf("function socialCount(");
  const f = src.slice(start, src.indexOf("\n}\n", start) + 3);
  const socialCount = new Function(`${f}; return socialCount;`)();
  const cases = { 0: "0", 999: "999", 1000: "1K", 1999: "1.9K", 9999: "9.9K", 999999: "999K", 1000000: "1M", 999999999: "999M", 25000000000: "25B", 5e15: "999T+", "-5": "0", 1.5: "1" };
  for (const [n, want] of Object.entries(cases)) assert.equal(socialCount(Number(n)), want, n);
  assert.equal(socialCount("abc"), "0");
  for (let e = 0; e < 18; e++) for (const k of [1, 9.99, 99.9, 999.9]) assert.ok(socialCount(k * 10 ** e).length <= 5, String(k * 10 ** e));
});

test("the feed row makes room for big numbers instead of pushing Save off", () => {
  assert.match(src, /const long = \[post\.likes, post\.comments, post\.mine \? 0 : post\.reposts, post\.views\]/);
  assert.match(src, /data-testid="social-actions" style=\{\{ display: "flex", flexWrap: "wrap"/);
  assert.match(src, /<span style=\{\{ marginLeft: "auto", display: "inline-flex"/);
});

test("the feed's like / comment / repost / share / views / save row is one rounded box", () => {
  const line = src.split("\n").find((l) => l.includes('data-testid="social-actions"'));
  assert.match(line, /borderRadius: 22, background: HT\.cardBg \|\| T\.surface, border: `1px solid \$\{T\.line\}`/);
  // 11 Dec: a step smaller, with each count's box trimmed so it centres on its icon.
  assert.match(src, /const ic = long \? 19 : 21;/);
  assert.match(src, /const digits = \{ textBoxTrim: "trim-both", textBoxEdge: "cap alphabetic" \};/);
  assert.match(src, /<span style=\{digits\}>\{socialCount\(post\.views \|\| 0\)\}<\/span>/);
});
