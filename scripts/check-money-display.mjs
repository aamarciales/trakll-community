import { readFileSync } from "node:fs";
import path from "node:path";
import { repoRoot, walk } from "./guard-scan.mjs";

const root = repoRoot();
const errors = [];

for (const file of walk(root, [".ts", ".tsx"])) {
  const rel = path.relative(root, file).split(path.sep).join("/");
  const text = readFileSync(file, "utf8");
  if (text.includes("formatMoneyCompact")) {
    errors.push(
      `${rel}: formatMoneyCompact was removed. Use formatMoney from apps/web/src/lib/money.ts, which keeps cents up to 2 decimal places and omits .00 when a COP amount is a whole number.`,
    );
  }
  if (rel === "apps/web/src/lib/money.ts") {
    if (
      /big\s*\?\s*0/.test(text) ||
      /minimumFractionDigits:\s*big/.test(text)
    ) {
      errors.push(
        `${rel}: formatMoney must not drop cents when the amount is >= $100. Fraction digits come from the currency, not the magnitude.`,
      );
    }
    const moneyBody = functionBody(text, "formatMoney");
    const axisBody = functionBody(text, "formatMoneyAxisTick");
    if (!moneyBody?.includes("currencyFractionDigits")) {
      errors.push(
        `${rel}: formatMoney must use currencyFractionDigits so USD/EUR keep 2 decimals and COP keeps cents up to 2 places without a trailing .00 on a whole peso.`,
      );
    }
    if (!text.includes('currency === "COP"') || !/max:\s*2/.test(text)) {
      errors.push(
        `${rel}: COP must use minimumFractionDigits 0 and maximumFractionDigits 2. Do not force 0 fraction digits on COP.`,
      );
    }
    if (moneyBody && /formatMajor\([^)]*,\s*0\s*\)/.test(moneyBody)) {
      errors.push(
        `${rel}: formatMoney must not pass 0 fraction digits. Value labels keep the currency's digits. Chart ticks use formatMoneyAxisTick.`,
      );
    }
    if (
      !axisBody?.includes("formatCompactMajor") ||
      !text.includes("compactMagnitude") ||
      !text.includes("isZeroAmount")
    ) {
      errors.push(
        `${rel}: formatMoneyAxisTick must use compact magnitudes ($4.2M, $1.2k, $950) and drop the minus when a tick rounds to zero.`,
      );
    }
    if (!/\$4\.2M/.test(text) || !/\$1\.2k/.test(text)) {
      errors.push(
        `${rel}: formatMoneyAxisTick needs a comment that ticks are compact ($4.2M, $1.2k, $950) because a full amount does not fit the axis.`,
      );
    }
  }
  if (
    text.includes("formatMoneyAxisTick") &&
    rel !== "apps/web/src/lib/money.ts" &&
    rel !== "apps/web/src/lib/money.test.ts" &&
    rel !== "apps/web/src/features/dashboard/components/DashboardCharts.tsx"
  ) {
    errors.push(
      `${rel}: formatMoneyAxisTick is only for the earnings chart Y-axis. Displayed amounts use formatMoney from apps/web/src/lib/money.ts.`,
    );
  }
  if (
    rel === "apps/web/src/features/dashboard/components/DashboardCharts.tsx"
  ) {
    const axis = text.match(/width=\{72\}[\s\S]{0,240}/);
    if (!axis || !axis[0].includes("formatMoneyAxisTick")) {
      errors.push(
        `${rel}: the earnings Y-axis tickFormatter must call formatMoneyAxisTick with width 72 so a compact tick fits. formatMoney stays on tooltips and totals.`,
      );
    }
  }
}

function functionBody(source, name) {
  const start = source.indexOf(`function ${name}`);
  if (start < 0) return null;
  const brace = source.indexOf("{", start);
  if (brace < 0) return null;
  let depth = 0;
  for (let i = brace; i < source.length; i += 1) {
    if (source[i] === "{") depth += 1;
    else if (source[i] === "}") {
      depth -= 1;
      if (depth === 0) return source.slice(brace, i + 1);
    }
  }
  return null;
}

if (errors.length > 0) {
  console.error("check-money-display failed:");
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}

console.log("check-money-display: ok");
