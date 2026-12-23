// One ID, one device per app (23 Dec 2026): a Helloo signed out because the
// ID was opened in Helloo on another phone or browser says so in words —
// when it happens, and when Helloo is opened fresh afterwards.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
const src = fs.readFileSync(new URL("../frontend/HellooApp.jsx", import.meta.url), "utf8");
test("the 'replaced' sign-out is explained", () => {
  assert.match(src, /d\.reason === "replaced" \? "Your GLOOBAL ID was opened in Helloo on another phone or browser/);
});
test("and explained on a fresh open too", () => {
  assert.match(src, /localStorage\.getItem\(GLOOBAL_SIGNED_OUT_WHY_KEY\) === "replaced"/);
});
