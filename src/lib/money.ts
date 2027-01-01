/**
 * All money is integer cents (minor units). Text input is converted with string
 * arithmetic only — never `Number(text) * 100`, which introduces float drift.
 */

const MAX_MINOR = Number.MAX_SAFE_INTEGER;
const MONEY_TEXT = /^\$?\s*(\d[\d,]*)(?:\.(\d{0,2}))?\s*$/;

/** Parse a USD amount typed by the user into integer cents, or null if invalid. */
export function parseMoneyToMinor(input: string): number | null {
  const match = MONEY_TEXT.exec(input.trim());
  if (!match) return null;

  const whole = match[1].replace(/,/g, "");
  const fraction = (match[2] ?? "").padEnd(2, "0");
  const cents = BigInt(whole) * 100n + BigInt(fraction);

  if (cents <= 0n || cents > BigInt(MAX_MINOR)) return null;
  return Number(cents);
}

/** Format integer cents as a USD amount with exactly two decimals. */
export function formatMinor(minor: number, currency = "USD"): string {
  const safe = BigInt(Math.trunc(minor));
  const negative = safe < 0n;
  const abs = negative ? -safe : safe;
  const dollars = abs / 100n;
  const cents = abs % 100n;
  const grouped = dollars.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${negative ? "-" : ""}${currency === "USD" ? "$" : ""}${grouped}.${cents
    .toString()
    .padStart(2, "0")}`;
}

/** Render a decimal USD string from integer cents (e.g. 2053 -> "20.53"). */
export function formatDecimalUSD(minor: number): string {
  return formatMinor(minor, "").trim();
}

/**
 * Convert a decimal percent string (e.g. "3.8") to integer basis points
 * (380) without floats. Returns null for malformed input.
 */
export function parsePercentToBasisPoints(percent: string): number | null {
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(percent.trim());
  if (!match) return null;
  const basis = BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  if (basis > BigInt(MAX_MINOR)) return null;
  return Number(basis);
}

/** Monthly cost of a subscription in cents; yearly is divided by 12 (half-up). */
export function toMonthlyMinor(amountMinor: number, cycle: "monthly" | "yearly"): number {
  return cycle === "yearly" ? Math.floor((amountMinor + 6) / 12) : amountMinor;
}
