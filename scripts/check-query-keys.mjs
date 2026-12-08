import { readFileSync } from "node:fs";
import path from "node:path";
import { repoRoot, walk } from "./guard-scan.mjs";

const root = repoRoot();
const errors = [];

function rel(file) {
  return path.relative(root, file).split(path.sep).join("/");
}

function arrayPrefixes(text) {
  const prefixes = [];
  for (const match of text.matchAll(/\[([\s\S]*?)\]/g)) {
    const first = match[1].match(/["']([^"']+)["']/);
    if (first) prefixes.push(first[1]);
  }
  return prefixes;
}

const DAY_BOUND = /startOf(?:Day|Week|Month|Year)|endOf(?:Day|Week|Month|Year)/;

for (const file of walk(root, [".ts", ".tsx"])) {
  const fileRel = rel(file);
  if (!fileRel.startsWith("apps/web/")) continue;
  const text = readFileSync(file, "utf8");

  if (/queryKey:\s*\[/.test(text)) {
    errors.push(
      `${fileRel}: queryKey array is inline. Use queryKeys from apps/web/src/lib/query-keys.ts or financeKeys from apps/web/src/features/finance/lib/query-keys.ts.`,
    );
  }

  if (fileRel.endsWith("apps/web/src/features/finance/lib/query-keys.ts")) {
    for (const prefix of arrayPrefixes(text)) {
      if (prefix !== "finance") {
        errors.push(
          `${fileRel}: key starts with "${prefix}". Every financeKeys array must start with "finance" so it cannot collide with Track keys.`,
        );
      }
    }
  }

  if (fileRel.endsWith("apps/web/src/lib/query-keys.ts")) {
    for (const prefix of arrayPrefixes(text)) {
      if (prefix === "finance") {
        errors.push(
          `${fileRel}: Track queryKeys must not use the "finance" namespace. Put Finance keys in financeKeys.`,
        );
      }
    }
  }

  if (fileRel.includes(".test.")) continue;
  const lines = text.split("\n");
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    if (!line.includes(".getTime(") || !/new Date\(\)/.test(line)) continue;
    if (DAY_BOUND.test(line)) continue;
    errors.push(
      `${fileRel}:${index + 1}: new Date().getTime() changes every render and was used as a React Query bound. Wrap it with startOfDay or endOfDay (see the day-stable range fix).`,
    );
  }
}

if (errors.length > 0) {
  console.error("check-query-keys failed:");
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}

console.log("check-query-keys: ok");
