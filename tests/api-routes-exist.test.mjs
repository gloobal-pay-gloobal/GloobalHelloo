// tests/api-routes-exist.test.mjs
//
// Every server address Helloo calls exists on GLOOBAL's server, with the
// same method (9 Dec 2026). Reads the code only — no server, no database.
// GLOOBAL's checkout is found the way build_app.mjs finds it:
// GLOOBAL_ROOT, else ../gloobalv3.
//
//   node --test tests/api-routes-exist.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const GLOOBAL = process.env.GLOOBAL_ROOT || path.join(ROOT, "..", "gloobalv3");
const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = path.join(dir, n); return statSync(p).isDirectory() ? walk(p) : [p]; });

const route = (method, raw) => ({ method: method.toUpperCase(), segs: raw.replace(/\/+$/, "").split("/").map((s) => (s.startsWith(":") || s.includes("${") ? "*" : s.toLowerCase())) });

function serverRoutes() {
  const files = [path.join(GLOOBAL, "server", "server.js"), ...walk(path.join(GLOOBAL, "server", "lib")).filter((f) => f.endsWith(".js"))];
  const out = [];
  const re = /app\.(get|post|put|patch|delete)\(\s*(['`])(\/[^'`]*)\2/g;
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    let m;
    while ((m = re.exec(src))) out.push(route(m[1], m[3]));
    // One handler for several addresses: app.get(['/a/:id', '/b/:id'], …).
    const many = /app\.(get|post|put|patch|delete)\(\s*\[([^\]]*)\]/g;
    while ((m = many.exec(src))) for (const p of m[2].match(/(['`])(\/[^'`]*)\1/g) || []) out.push(route(m[1], p.slice(1, -1)));
  }
  return out;
}

function hellooCalls() {
  const files = walk(path.join(ROOT, "frontend")).filter((f) => /\.(js|jsx)$/.test(f));
  const out = [];
  // hellooHttp.get("/api/…"), gloobalApiClient.post(`/api/…`), and fetch-style
  // helpers that take the address first.
  const re = /\.(get|post|put|patch|delete|del)\(\s*(["'`])(\/api\/[^"'`]*)\2/g;
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    let m;
    while ((m = re.exec(src))) {
      const method = m[1] === "del" ? "DELETE" : m[1].toUpperCase();
      let a = m[3].split("?")[0];
      a = a.replace(/([^/])\$\{.*$/, "$1").replace(/\$\{[^}]*\}?/g, "*").replace(/\/+$/, "");
      out.push({ method, address: a, segs: a.split("/").map((x) => (x.includes("*") ? "*" : x.toLowerCase())), where: `${path.relative(ROOT, f)}:${src.slice(0, m.index).split("\n").length}` });
    }
  }
  return out;
}

const here = existsSync(path.join(GLOOBAL, "server", "server.js"));

test("GLOOBAL's server is found next to Helloo", { skip: !here && "set GLOOBAL_ROOT to the GloobalV3 checkout" }, () => {
  assert.ok(serverRoutes().length > 300);
  assert.ok(hellooCalls().length > 40, "Helloo's calls are found");
});

test("every address Helloo calls has a server route with the same method", { skip: !here && "no GLOOBAL checkout" }, () => {
  const routes = serverRoutes();
  const missing = [];
  for (const c of hellooCalls()) {
    const ok = routes.some((r) => r.method === c.method && r.segs.length === c.segs.length && r.segs.every((s, i) => s === "*" || c.segs[i] === "*" || s === c.segs[i]));
    if (!ok) missing.push(`${c.method} ${c.address}   (${c.where})`);
  }
  assert.deepEqual([...new Set(missing)], [], `Helloo calls with no server route:\n${[...new Set(missing)].join("\n")}`);
});
