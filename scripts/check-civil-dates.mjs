import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { repoRoot, walk } from "./guard-scan.mjs";

const root = repoRoot();
const here = path.dirname(fileURLToPath(import.meta.url));
const baselinePath = path.join(here, "civil-date-baseline.txt");
const errors = [];

const PARSE_ISO = /parseISO\s*\(/g;
const DATE_ONLY = /new Date\(\s*["']\d{4}-\d{2}-\d{2}/g;
const UTC_HELPERS = [
  "formatDayKey",
  "startOfDayMs",
  "startOfMonthMs",
  "startOfWeekMs",
  "endOfWeekMs",
];

function rel(file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function isTest(fileRel) {
  return fileRel.includes(".test.");
}

function count(text, pattern) {
  return text.match(pattern)?.length ?? 0;
}

function loadBaseline() {
  const max = new Map();
  const text = readFileSync(baselinePath, "utf8");
  for (const line of text.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const [file, kind, raw] = trimmed.split(/\s+/);
    max.set(`${file} ${kind}`, Number(raw));
  }
  return max;
}

const baseline = loadBaseline();
const seen = new Set();

for (const file of walk(root, [".ts", ".tsx"])) {
  const fileRel = rel(file);
  const text = readFileSync(file, "utf8");
  const finance = fileRel.startsWith("apps/web/src/features/finance/");

  if (fileRel.startsWith("apps/api/") && !isTest(fileRel)) {
    for (const name of UTC_HELPERS) {
      if (text.includes(name)) {
        errors.push(
          `${fileRel}: ${name} buckets instants in UTC. Use zonedParts from packages/shared/src/lib/civil-time.ts and apps/api/src/lib/zoned-range.ts with the caller's IANA timeZone.`,
        );
      }
    }
    if (/\.getFullYear\s*\(/.test(text) || /\.getMonth\s*\(/.test(text)) {
      errors.push(
        `${fileRel}: host getFullYear/getMonth follows UTC on the Worker. Bucket with zonedParts (packages/shared/src/lib/civil-time.ts) and pass timeZone.`,
      );
    }
  }

  if (isTest(fileRel)) continue;

  const parseCount = count(text, PARSE_ISO);
  const dateOnlyCount = count(text, DATE_ONLY);
  if (finance) {
    for (const [kind, actual] of [
      ["parseISO", parseCount],
      ["date-only-new-Date", dateOnlyCount],
    ]) {
      if (actual === 0) continue;
      const key = `${fileRel} ${kind}`;
      seen.add(key);
      const allowed = baseline.get(key) ?? 0;
      if (actual > allowed) {
        errors.push(
          `${fileRel}: ${actual} ${kind} call(s); baseline allows ${allowed}. Parse yyyy-MM-dd with parseLocalDateKey from apps/web/src/lib/civil-date.ts. Do not add parseISO or new Date("yyyy-MM-dd").`,
        );
      }
    }
    continue;
  }

  if (parseCount > 0) {
    errors.push(
      `${fileRel}: parseISO treats yyyy-MM-dd as UTC midnight. Use parseLocalDateKey from apps/web/src/lib/civil-date.ts.`,
    );
  }
  if (dateOnlyCount > 0) {
    errors.push(
      `${fileRel}: new Date("yyyy-MM-dd") is UTC midnight. Use parseLocalDateKey from apps/web/src/lib/civil-date.ts.`,
    );
  }
}

for (const key of baseline.keys()) {
  if (!seen.has(key)) {
    const [file, kind] = key.split(" ");
    errors.push(
      `${file}: baseline still lists ${kind}, but the file no longer has it. Lower scripts/civil-date-baseline.txt so the ratchet cannot hide a reintroduction.`,
    );
  }
}

if (errors.length > 0) {
  console.error("check-civil-dates failed:");
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}

console.log("check-civil-dates: ok");
