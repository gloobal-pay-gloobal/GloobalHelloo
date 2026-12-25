// 25 Dec 2026: Helloo said "Your PIN was changed" for every revoked session,
// including "Sign out other phones" in GLOOBAL, and printed the raw reason
// and API path on the sign-in screen. Each cause gets its own words; the
// code goes to the console only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../frontend/HellooApp.jsx", import.meta.url), "utf8");
const server = readFileSync(new URL("../../gloobalv3/server/server.js", import.meta.url), "utf8");
const http = readFileSync(new URL("../../gloobalv3/backend/services/api/httpClient.js", import.meta.url), "utf8");

test("the server records which action signed sessions out, and says it in the 401", () => {
  for (const why of ["pin_change", "pin_reset", "sign_out_others"]) {
    assert.match(server, new RegExp(`credentialsInvalidatedWhy: '${why}'`), `${why} is not recorded`);
  }
  assert.match(server, /reason: 'revoked', why: user\.credentialsInvalidatedWhy/);
  assert.match(http, /why: \(parsed && parsed\.why\)/);
});

test("Helloo names the real cause", () => {
  assert.match(app, /d\.why === "sign_out_others" \? "You chose \\u201cSign out other phones\\u201d in GLOOBAL/);
  assert.match(app, /d\.why === "pin_reset" \? "Your PIN was reset/);
});

test("no reason code or API path on the screen", () => {
  assert.match(app, /setOutNote\(`\$\{words\} Sign in again\.`\)/);
  assert.doesNotMatch(app, /\[d\.reason, d\.path\]\.filter\(Boolean\)\.join\(" · "\)\}\)/);
});
