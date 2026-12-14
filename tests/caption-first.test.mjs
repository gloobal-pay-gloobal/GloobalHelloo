// A post reads: name once at the top, then what they wrote, then the
// picture. Hashtags still place the post but are not shown. (10 Dec 2026)
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../frontend/screens/Social.jsx", import.meta.url), "utf8");
const shown = new Function(src.slice(src.indexOf("function socialCaptionShown("), src.indexOf("\n}\n", src.indexOf("function socialCaptionShown(")) + 3) + "; return socialCaptionShown;")();

test("hashtags are taken out of what a post shows", () => {
  assert.equal(shown("Closing a sale #sales #training"), "Closing a sale");
  assert.equal(shown("#food #delhi"), "");
  assert.equal(shown("Momos 🥟 #food\n#delhi"), "Momos 🥟");
  assert.equal(shown("a#b stays"), "a#b stays");
  assert.equal(shown("Part 1\n\n\n\n#x1\nPart 2"), "Part 1\n\nPart 2");
});

test("comments keep their hashtags as written", () => {
  assert.match(src, /<SocialCaption text=\{c\.text\} mentions=\{c\.mentions\} onMention=\{onMention\} showTags \/>/);
});

test("the feed card: caption before the picture, the name not repeated", () => {
  const card = src.slice(src.indexOf("function SocialPostCard("), src.indexOf("function SocialPostCard(") + 9000);
  assert.ok(card.indexOf('data-testid="social-post-caption"') < card.indexOf("aspectRatio: video"));
  assert.doesNotMatch(card, /<b>\{a\.handle \|\| a\.name\}<\/b> <HellooBadge/);
});

test("New post: Say something comes before the pictures", () => {
  const c = src.slice(src.indexOf("function SocialComposer("));
  assert.ok(c.indexOf('data-testid="social-caption"') < c.indexOf("files.length === 0 ? <button"));
});

test("New post: the Say something box is bigger than the picture box", () => {
  assert.match(src, /data-testid="social-caption" style=\{\{[^}]*minHeight: status \? undefined : 200/);
  assert.match(src, /className="v2-tap" style=\{\{ height: status \? 240 : 150/);
});

test("feed media: smooth corners, a square for pictures, an upright rectangle for reels and videos", () => {
  assert.match(src, /data-testid="social-post-media" onClick=\{onTap\} style=\{\{ position: "relative", width: "calc\(100% - 24px\)", margin: "0 12px", aspectRatio: video \? "4 \/ 5" : "1 \/ 1",[^}]*borderRadius: HELLOO_MEDIA_RADIUS/);
});

test("no 'View all comments' line under a post: the comment icon opens the list", () => {
  const card = src.slice(src.indexOf("function SocialPostCard("), src.indexOf("function SocialPostCard(") + 12000);
  assert.doesNotMatch(card, /View \{post\.comments === 1/);
  assert.match(card, /onClick=\{\(\) => act\.comments\(post\)\} aria-label="Comments"/);
});
