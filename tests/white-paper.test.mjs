// The founder (23 Dec 2026): "that white background everywhere in GLOOBAL
// and Helloo". GLOOBAL's light themes went white in 109; Helloo read the raw
// palette and kept the tint, and the splash (manifest) and page behind the
// app were #F6F5FC. Light themes are white paper; dark themes stay dark.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (p) => fs.readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("Helloo's GLOOBAL themes: a light theme's page is white, a dark one stays dark", () => {
  const src = read("frontend/constants/hellooThemes.jsx");
  assert.match(src, /const paper = p\.dark \? p\.bg : "#FFFFFF";/);
  assert.match(src, /t: \{ bg: paper,/);
  assert.match(src, /ht: \{ wash: paper,/);
});

test("the default wash is white, not a lavender gradient", () => {
  assert.match(read("frontend/constants/hellooTheme.jsx"), /wash: "#FFFFFF"\n\};/);
});

test("the splash and the page behind the app are white", () => {
  assert.match(read("public/manifest.webmanifest"), /"background_color": "#FFFFFF"/);
  assert.match(read("gloobal-helloo-preview/vite.config.js"), /background_color: "#FFFFFF"/);
  assert.match(read("gloobal-helloo-preview/index.html"), /html, body \{ margin: 0; height: 100%; background: #FFFFFF;/);
});
