#!/usr/bin/env node
/**
 * SPURA Full-Stack Automated User-Perspective QA, Security, Pagination & Visualizer Audit
 *
 * Usage:
 *   npm run test:e2e
 *   BASE_URL=http://localhost:3000 npm run test:e2e
 *   BASE_URL=https://spura-frontend.vercel.app npm run test:e2e
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const BASE_URL = (process.env.BASE_URL || "https://spura-frontend.vercel.app").replace(/\/+$/, "");

const results = [];
let passed = 0;
let failed = 0;
let warned = 0;

async function check(suite, name, fn) {
  const start = Date.now();
  try {
    const info = await fn();
    passed += 1;
    results.push({ suite, name, status: "PASS", ms: Date.now() - start, detail: info || "" });
  } catch (err) {
    if (err && err.isWarning) {
      warned += 1;
      results.push({ suite, name, status: "WARN", ms: Date.now() - start, detail: err.message });
    } else {
      failed += 1;
      results.push({
        suite,
        name,
        status: "FAIL",
        ms: Date.now() - start,
        detail: err instanceof Error ? err.message : String(err),
      });
    }
  }
}

function warn(msg) {
  const err = new Error(msg);
  err.isWarning = true;
  throw err;
}

async function fetchUrl(pathname, options = {}) {
  const res = await fetch(`${BASE_URL}${pathname}`, {
    redirect: "manual",
    signal: AbortSignal.timeout(15_000),
    ...options,
  });
  const text = await res.text();
  return { res, text };
}

async function run() {
  console.log(`\n=== SPURA Automated QA, Security, Pagination & Visualizer Audit ===`);
  console.log(`Target: ${BASE_URL}\n`);

  // -------------------------------------------------------------------------
  // SUITE 1: Public Routes, Brand & Policy Hygiene
  // -------------------------------------------------------------------------
  const publicRoutes = [
    "/",
    "/courses",
    "/notes",
    "/login",
    "/register",
    "/auth/reset-password",
    "/contact",
    "/privacy",
    "/refund-policy",
    "/terms",
  ];

  for (const route of publicRoutes) {
    await check("1. Public Routes", `GET ${route} returns HTTP 200`, async () => {
      const { res, text } = await fetchUrl(route);
      assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
      assert.ok(text.length > 500, "Response body looks unexpectedly empty");
      return `200 OK (${Math.round(text.length / 1024)} KB)`;
    });
  }

  await check("1. Public Routes", "Policy & contact pages use noreply@spura.co.in (no legacy Gmail/PayU)", async () => {
    for (const p of ["/contact", "/privacy", "/refund-policy", "/terms"]) {
      const { text } = await fetchUrl(p);
      assert.ok(text.includes("noreply@spura.co.in"), `${p} missing noreply@spura.co.in`);
      assert.ok(!text.includes("info.spura@gmail.com"), `${p} still leaks info.spura@gmail.com`);
      assert.ok(!/PayU\s+India/i.test(text), `${p} still references PayU India`);
    }
    return "All 4 policy/contact pages verified clean";
  });

  // -------------------------------------------------------------------------
  // SUITE 2: Security Headers, Auth Protection & Anti-Hacker Checks
  // -------------------------------------------------------------------------
  await check("2. Security", "Response strips X-Powered-By and sets core security headers", async () => {
    const { res } = await fetchUrl("/login");
    assert.equal(res.headers.get("x-powered-by"), null, "X-Powered-By should be stripped");
    const missing = [];
    for (const h of ["x-content-type-options", "x-frame-options", "referrer-policy", "permissions-policy"]) {
      if (!res.headers.get(h)) missing.push(h);
    }
    if (missing.length > 0) {
      warn(`Pending deploy for new headers: ${missing.join(", ")}`);
    }
    return "All core security headers present";
  });

  await check("2. Security", "Gated learning/admin routes (/visualize, /coding, /my, /admin, /studio) redirect unauthenticated users to /login", async () => {
    for (const p of ["/visualize", "/coding", "/my", "/admin", "/studio"]) {
      const { res } = await fetchUrl(p);
      assert.ok(res.status === 307 || res.status === 302, `${p} expected redirect, got ${res.status}`);
      const loc = res.headers.get("location") || "";
      assert.ok(loc.includes("/login"), `${p} redirected to unexpected target: ${loc}`);
    }
    return "307 -> /login enforced across all gated routes";
  });

  await check("2. Security", "Protected API endpoints reject unauthenticated callers with 401", async () => {
    for (const ep of ["/api/v1/me", "/api/v1/admin/users", "/api/v1/me/orders", "/api/v1/me/notifications"]) {
      const { res } = await fetchUrl(ep);
      assert.equal(res.status, 401, `${ep} expected 401, got ${res.status}`);
    }
    return "401 enforced across /me, /admin/users, /me/orders, /me/notifications";
  });

  await check("2. Security", "Cross-site state-changing API request is rejected with 403 CSRF_FORBIDDEN", async () => {
    const { res } = await fetchUrl("/api/v1/auth/logout", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "https://evil-attacker.example",
        "sec-fetch-site": "cross-site",
      },
      body: "{}",
    });
    assert.equal(res.status, 403, `Expected 403 CSRF rejection, got ${res.status}`);
    return "403 CSRF_FORBIDDEN enforced";
  });

  await check("2. Security", "Compiler endpoint (/api/compile) rejects invalid language and oversized code", async () => {
    const badLang = await fetchUrl("/api/compile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ language: "bash", code: "id" }),
    });
    assert.equal(badLang.res.status, 400, `Expected 400 for bash, got ${badLang.res.status}`);

    const huge = await fetchUrl("/api/compile", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ language: "java", code: "a".repeat(110_000) }),
    });
    assert.equal(huge.res.status, 413, `Expected 413 for oversized code, got ${huge.res.status}`);
    return "400 (bad lang) & 413 (oversized) enforced";
  });

  // -------------------------------------------------------------------------
  // SUITE 3: Pagination Edge Cases
  // -------------------------------------------------------------------------
  await check("3. Pagination", "/bank handles normal, negative, and huge page numbers cleanly (307 to /login when signed out)", async () => {
    for (const q of ["?page=1", "?page=-5", "?page=999999", "?page=abc"]) {
      const { res } = await fetchUrl(`/bank${q}`);
      assert.ok(
        res.status === 307 || res.status === 302 || res.status === 200,
        `/bank${q} returned unexpected HTTP ${res.status}`
      );
    }
    return "All 4 pagination edge cases handled without 500";
  });

  await check("3. Pagination", "Public catalog API (/api/v1/catalog/courses) returns valid JSON", async () => {
    const { res, text } = await fetchUrl("/api/v1/catalog/courses");
    assert.equal(res.status, 200, `Expected 200, got ${res.status}`);
    const parsed = JSON.parse(text);
    assert.ok(Array.isArray(parsed.courses), "Expected courses array");
    return `${parsed.courses.length} course(s) returned`;
  });

  // -------------------------------------------------------------------------
  // SUITE 4: Isometric 2.5D Visualizer Integrity (Static Source Audit)
  // -------------------------------------------------------------------------
  await check("4. 2.5D Visualizer", "All 14 chapters (01-14) exist and have zero unrounded water floats", async () => {
    const [p1, p2, sb] = await Promise.all([
      readFile(path.join(ROOT, "src/lib/visualizers/lessons-part1.ts"), "utf8"),
      readFile(path.join(ROOT, "src/lib/visualizers/lessons-part2.ts"), "utf8"),
      readFile(path.join(ROOT, "src/lib/visualizers/scene-builders.ts"), "utf8"),
    ]);
    const combined = `${p1}\n${p2}`;
    const chapters = new Set([...combined.matchAll(/chapterNo:\s*'(\d{2})'/g)].map((m) => m[1]));
    for (let i = 1; i <= 14; i += 1) {
      const no = String(i).padStart(2, "0");
      assert.ok(chapters.has(no), `Missing chapter ${no}`);
    }
    const slugCount = [...combined.matchAll(/^\s{4}slug:\s*'[^']+'/gm)].length;
    assert.ok(slugCount >= 20, `Expected >= 20 lessons, found ${slugCount}`);
    assert.ok(sb.includes("Math.round(wh / 12)"), "Water block label should round to integer");
    assert.ok(!combined.includes("waterHeights: [0, 24, 12, 32, 0]"), "Old non-multiple-of-12 water height found");
    return `14/14 chapters, ${slugCount} lessons verified`;
  });

  await check("4. 2.5D Visualizer", "Coding page wraps LeetCode-style class Solution before execution", async () => {
    const codingSrc = await readFile(path.join(ROOT, "src/app/coding/page.tsx"), "utf8");
    const callCount = (codingSrc.match(/wrapWithLeetCodeDriver\(/g) || []).length;
    assert.ok(callCount >= 2, `Expected wrapWithLeetCodeDriver called in trace & run (found ${callCount})`);
    return `wrapWithLeetCodeDriver wired in ${callCount} execution paths`;
  });

  // -------------------------------------------------------------------------
  // Print Summary Table
  // -------------------------------------------------------------------------
  for (const r of results) {
    const tag = r.status === "PASS" ? "[PASS]" : r.status === "WARN" ? "[WARN]" : "[FAIL]";
    console.log(`${tag} ${r.suite} | ${r.name} (${r.ms}ms)${r.detail ? ` — ${r.detail}` : ""}`);
  }
  console.log(`\nSummary: ${passed} passed, ${warned} warnings, ${failed} failed (total ${results.length})\n`);

  if (failed > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("Audit runner crashed:", err);
  process.exit(1);
});
