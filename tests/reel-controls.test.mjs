// Reels: one tap opens sound / pause-play / start again / Auto scroll in
// the middle; pausing puts them away; Auto scroll moves on at the end
// (9 Dec 2026).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const src = readFileSync(new URL("../frontend/screens/Social.jsx", import.meta.url), "utf8");
const video = src.slice(src.indexOf("function SocialVideo("), src.indexOf("function SocialTagCard("));

test("the full-screen video has the four controls in the middle", () => {
  for (const id of ["social-video-controls", "social-video-sound", "social-video-play", "social-video-replay", "social-video-autoscroll"]) assert.ok(video.includes(`data-testid="${id}"`), id);
  assert.match(video, /justifyContent: "center"/);
});

test("pausing puts the controls away and a paused video is not restarted on its own", () => {
  assert.match(video, /userPaused\.current = true; v\.pause\(\); setOpen\(false\);/);
  assert.match(video, /if \(!userPaused\.current\) v\.play\(\)/);
});

test("one tap waits, so a double tap stays a like", () => {
  assert.match(video, /if \(tapTimer\.current\) \{ clearTimeout\(tapTimer\.current\); tapTimer\.current = null; return; \}/);
});

test("Auto scroll: plays once, then the next reel; the choice is kept on the phone", () => {
  assert.match(video, /loop=\{!\(controls && autoScroll && onEnded\)\}/);
  assert.match(src, /localStorage\.setItem\(socialAutoScrollKey, on \? "1" : "0"\)/);
  assert.match(src, /onNext=\{i \+ 1 < posts\.length \? \(\) => goNext\(i\) : null\}/);
});

test("a post in the feed keeps its small sound button", () => {
  assert.match(video, /\{!controls \? <button onClick=\{stop\(\(\) => onMuted\(!muted\)\)\}/);
});
