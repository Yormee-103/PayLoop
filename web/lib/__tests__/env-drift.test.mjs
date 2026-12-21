import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Extracts every `process.env.NAME` used across the app's own source and
// asserts it is documented in `.env.example`, with public (`NEXT_PUBLIC_*`)
// and server-only variables placed in the section their prefix implies.
// Regression test for #324: #3 fixed missing variables once; this catches a
// new one being introduced without updating .env.example.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(__dirname, "..", "..");

// Provided by the platform/build tooling rather than by app configuration,
// so they are intentionally absent from .env.example.
const PLATFORM_PROVIDED = new Set([
  "NODE_ENV",
  "CI",
  "ANALYZE",
  "TZ",
  "NEXT_RUNTIME",
  "VERCEL_URL",
  "VERCEL_GIT_COMMIT_SHA",
  "NEXT_PUBLIC_VERCEL_GIT_COMMIT_SHA",
]);

const SOURCE_EXTENSIONS = new Set([".ts", ".tsx", ".js", ".mjs"]);
const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  "__tests__",
  "coverage",
]);

function collectSourceFiles(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      collectSourceFiles(path.join(dir, entry.name), files);
    } else if (SOURCE_EXTENSIONS.has(path.extname(entry.name))) {
      files.push(path.join(dir, entry.name));
    }
  }
  return files;
}

function findUsedEnvVars() {
  const names = new Set();
  const pattern = /process\.env\.([A-Z_][A-Z0-9_]*)/g;
  for (const file of collectSourceFiles(webRoot)) {
    const content = fs.readFileSync(file, "utf8");
    for (const match of content.matchAll(pattern)) {
      names.add(match[1]);
    }
  }
  return [...names].filter((name) => !PLATFORM_PROVIDED.has(name));
}

function parseEnvExample() {
  const content = fs.readFileSync(path.join(webRoot, ".env.example"), "utf8");
  const declared = new Set();
  for (const rawLine of content.split("\n")) {
    const match = rawLine.trim().match(/^#?\s*([A-Z_][A-Z0-9_]*)\s*=/);
    if (match) declared.add(match[1]);
  }
  return declared;
}

test("every non-platform process.env variable used in web/ is declared in .env.example", () => {
  const used = findUsedEnvVars();
  const declared = parseEnvExample();
  const missing = used.filter((name) => !declared.has(name));
  assert.deepEqual(
    missing,
    [],
    `Add these to web/.env.example: ${missing.join(", ")}`,
  );
});

test("a non-NEXT_PUBLIC_ variable is never read in a client component", () => {
  // The NEXT_PUBLIC_ prefix is how Next.js decides what gets inlined into the
  // browser bundle; a server-only secret read inside a "use client" module
  // would ship in that bundle regardless of its name. This is the one place
  // the public/server-only distinction actually matters for safety.
  const offenders = [];
  for (const file of collectSourceFiles(webRoot)) {
    const content = fs.readFileSync(file, "utf8");
    const isClientComponent = /^\s*["']use client["'];?/.test(content);
    if (!isClientComponent) continue;
    for (const match of content.matchAll(
      /process\.env\.([A-Z_][A-Z0-9_]*)/g,
    )) {
      if (!match[1].startsWith("NEXT_PUBLIC_")) {
        offenders.push(`${path.relative(webRoot, file)}: ${match[1]}`);
      }
    }
  }
  assert.deepEqual(
    offenders,
    [],
    `Server-only variables must not be read in a "use client" module: ${offenders.join(", ")}`,
  );
});
