// tests/pay-like-gloobal.test.mjs
//
// Paying in Helloo works the way paying in GLOOBAL does (9 Dec 2026, the
// founder): the same ways to pay, the real method on the receipt (with
// "via Helloo"), the right side on each end, and location on first.
// Reads the code; the server half is tested in GloobalV3
// (server/tests/pay-via-helloo.test.mjs).
//
//   node --test tests/pay-like-gloobal.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const app = readFileSync(new URL("../frontend/HellooApp.jsx", import.meta.url), "utf8");
const thread = readFileSync(new URL("../frontend/screens/Thread.jsx", import.meta.url), "utf8");
const body = (start) => app.slice(app.indexOf(start), app.indexOf("\n  };", app.indexOf(start)));

test("no payment says it was paid with \"helloo\" any more", () => {
  assert.doesNotMatch(app, /payMethod: "helloo",/);
  for (const where of ["const payNow = async", "const orderNow = async"]) {
    const b = body(where);
    assert.match(b, /payMethod: funded\.payMethod,/, `${where}: the method picked`);
    assert.match(b, /via: "helloo",/, `${where}: made in Helloo`);
    assert.match(b, /essentialsDrawKey: funded\.essentialsDrawKey,/, `${where}: what Essentials carried`);
    assert.match(b, /fromCreator: payFromCreator,/, `${where}: from the side you are on`);
  }
});

test("the same ways to pay as GLOOBAL's Send, each saying if it covers this", () => {
  assert.match(app, /\{ key: "gbank", label: "Gloobal Bank", name: "GLOOBAL Bank",/);
  assert.match(app, /\{ key: "gessentials", label: "Gloobal Essentials", name: "My Essentials",/);
  assert.match(app, /\{ key: "gpaylater", label: "Gloobal PayLater", name: "GLOOBAL PayLater",/);
  assert.match(app, /\{ key: "local", label: "Local Banks", name: "Local Banks",/);
  assert.match(app, /GloobalApi\.getPaylaterDaily/);
  assert.match(app, /GloobalApi\.getEssentials/);
  // Essentials tops the bank up first, as on Send, and names the draw.
  assert.match(app, /const drawn = await GloobalApi\.drawEssentials\(/);
  assert.match(thread, /function HellooPayFunding\(\{ methods = \[\], value, onPick, location \}\)/);
});

test("from your side, to their side — recorded, and left off the Pay screen (the receipt says it)", () => {
  assert.match(app, /const payFromCreator = Boolean\(activeFace && activeFace\.kind === "shop" && activeFace\.primary\);/);
  assert.match(body("const payNow = async"), /toCreator: person\.side === "shop",/);
  assert.match(body("const orderNow = async"), /toCreator: true,/);
  assert.doesNotMatch(thread, /helloo-pay-from|helloo-pay-to/);
  // The person Helloo pays keeps the side the server gave the chat.
  assert.match(readFileSync(new URL("../frontend/hellooClient.jsx", import.meta.url), "utf8"), /side: card\.side === "shop" \? "shop" : "self",/);
});

test("location is on before paying, checked again when Pay is pressed", () => {
  assert.match(app, /const payLoc = usePaymentLocationStatus\(paySheetOpen\);/);
  assert.match(body("const startPay = async"), /if \(!\(await hellooLocationOk\(\)\)\)/);
  assert.match(body("const payNow = async"), /if \(!\(await hellooLocationOk\(\)\)\) throw new Error\(HELLOO_LOCATION_NEEDED\);/);
  assert.match(body("const orderNow = async"), /if \(!\(await hellooLocationOk\(\)\)\) throw new Error\(HELLOO_LOCATION_NEEDED\);/);
  // While it is off, GLOOBAL's note stands where the final Pay goes (step
  // two of paying, since 10 Dec).
  assert.match(thread, /\{blockPay \? null : <HellooPrimary disabled=\{!n \|\| busy\} onClick=\{onSend\}/);
  assert.match(thread, /<PayLocationNotice state=\{location\.state\} busy=\{location\.busy\} onTurnOn=\{location\.request\} \/>/);
});

test("the Pay screen is full size, and the ways to pay are one under another (9 Dec)", () => {
  assert.match(thread, /<HellooSheet onClose=\{onClose\} label="Gloobal Pay" title=\{mode === "send" \? "Pay" : "Request"\} full>/);
  assert.match(thread, /role="radiogroup" aria-label="Pay with" style=\{\{ display: "flex", flexDirection: "column", gap: 8 \}\}/);
  const shell = readFileSync(new URL("../frontend/components/hellooShell.jsx", import.meta.url), "utf8");
  assert.match(shell, /function HellooSheet\(\{ title, onClose, children, label, zIndex = 60, full = false \}\)/);
});
