// Soocial (14 Dec 2026, the founder): "replace Social with Soocial, the same
// combo as Helloo, GLOOBAL, Hooman", and no Tip on a personal profile.
//
//   node --test tests/soocial-name.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const FRONT = path.join(ROOT, "frontend");
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : /\.jsx?$/.test(e.name) ? [path.join(dir, e.name)] : []));

test("S●●CIAL is drawn like HELL●●: two coloured discs for the two Os", () => {
  const theme = read("frontend/constants/hellooTheme.jsx");
  const mark = theme.slice(theme.indexOf("function SoocialWordmark("), theme.indexOf("function SoocialWordmark(") + 1600);
  assert.match(mark, /S\{dot\(c1\)\}\{dot\(c2\)\}cial/);
  assert.match(mark, /aria-label=\{`Soocial\$\{suffix\}`\}/);
  assert.match(mark, /HELLOO_DOT_COLORS/);
});

test("no word on screen still says Social", () => {
  const said = [];
  for (const f of files(FRONT)) {
    const src = fs.readFileSync(f, "utf8").replace(/\/\/[^\n]*/g, "");
    // Strings and JSX text: "…", `…`, >…<
    for (const m of src.matchAll(/"[^"\n]*"|`[^`]*`|>[^<{}\n]*</g)) if (/\bSocial\b/.test(m[0]) && !/testid|data-/.test(m[0])) said.push(`${path.relative(ROOT, f)}: ${m[0].slice(0, 80)}`);
  }
  assert.deepEqual(said, []);
});

test("the bar names it GLOOBAL Soocial", () => {
  const shell = read("frontend/components/hellooShell.jsx");
  assert.equal((shell.match(/"GLOOBAL Soocial"/g) || []).length, 2);
});

test("Tip only on a shop or creator's page, never on a person's own (personal) profile", () => {
  const src = read("frontend/screens/Social.jsx");
  const profile = src.slice(src.indexOf("function SocialProfile("), src.indexOf("function SocialProfile(") + 9000);
  assert.match(profile, /\(p\.side \|\| card\.side\) === "shop" \? icon\(SxCoins, "Tip"/);
  assert.doesNotMatch(profile.replace(/\(p\.side \|\| card\.side\) === "shop" \? icon\(SxCoins, "Tip"/, ""), /icon\(SxCoins, "Tip"/, "a Tip with no side check");
});
