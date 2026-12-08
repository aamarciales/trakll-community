import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));

export function repoRoot(argv = process.argv) {
  const index = argv.indexOf("--root");
  if (index >= 0 && argv[index + 1]) return path.resolve(argv[index + 1]);
  return path.resolve(HERE, "..");
}

const SKIP = new Set([
  "node_modules",
  "dist",
  ".wrangler",
  "drizzle",
  ".git",
  "target",
]);

export function walk(dir, extensions, out = []) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return out;
  }
  for (const name of entries) {
    if (SKIP.has(name)) continue;
    const full = path.join(dir, name);
    let st;
    try {
      st = statSync(full);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      // A nested checkout (for example a local recovery copy) is not this repo.
      if (existsSync(path.join(full, ".git"))) continue;
      walk(full, extensions, out);
    }
    else if (extensions.some((ext) => name.endsWith(ext))) out.push(full);
  }
  return out;
}
