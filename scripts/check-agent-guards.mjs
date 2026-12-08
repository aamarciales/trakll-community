import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const checks = [
  "check-money-display.mjs",
  "check-civil-dates.mjs",
  "check-query-keys.mjs",
];
const extra = process.argv.slice(2);
let failed = false;

for (const name of checks) {
  const file = path.join(here, name);
  if (!existsSync(file)) continue;
  const result = spawnSync(process.execPath, [file, ...extra], {
    stdio: "inherit",
  });
  if (result.status !== 0) failed = true;
}

if (failed) process.exit(1);
