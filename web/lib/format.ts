import { config } from "./config.ts";

// Token amounts are integers in "stroops" of the token (7 decimals for USDC).
// The UI works in human units; convert at the boundary.

export function toBaseUnits(
  human: string | number,
  decimals: number = config.tokenDecimals
): bigint {
  const s = typeof human === "number" ? human.toString() : human.trim();
  if (!s) return 0n;
  const [whole, frac = ""] = s.split(".");
  const fracPadded = (frac + "0".repeat(decimals)).slice(0, decimals);
  const sign = whole.startsWith("-") ? -1n : 1n;
  const wholeAbs = whole.replace("-", "") || "0";
  return sign * (BigInt(wholeAbs) * 10n ** BigInt(decimals) + BigInt(fracPadded || "0"));
}

export function fromBaseUnits(
  base: bigint | string | number,
  decimals: number = config.tokenDecimals
): string {
  const b = typeof base === "bigint" ? base : BigInt(base);
  // Work on the magnitude so a negative remainder never leaks its own sign
  // into the fraction ("-1.-5").
  const negative = b < 0n;
  const abs = negative ? -b : b;
  const divisor = 10n ** BigInt(decimals);
  const whole = abs / divisor;
  const frac = (abs % divisor).toString().padStart(decimals, "0").replace(/0+$/, "");
  const sign = negative ? "-" : "";
  return frac ? `${sign}${whole}.${frac}` : `${sign}${whole}`;
}

// Locale-aware grouping: "en" uses commas, "fr" uses narrow no-break spaces.
export function formatAmount(
  base: bigint | string | number,
  decimals: number = config.tokenDecimals,
  locale: string | undefined = undefined
): string {
  const human = fromBaseUnits(base, decimals);
  const [whole, frac] = human.split(".");
  const grouped = new Intl.NumberFormat(locale, { useGrouping: true })
    .format(BigInt(whole));
  return frac ? `${grouped}${decimalSeparator(locale)}${frac}` : grouped;
}

function decimalSeparator(locale: string | undefined): string {
  const parts = new Intl.NumberFormat(locale).formatToParts(1.1);
  return parts.find((p) => p.type === "decimal")?.value ?? ".";
}

export function formatNaira(amount: number, locale: string = "en-NG"): string {
  if (!Number.isFinite(amount)) return "₦0.00";
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency: "NGN",
  }).format(amount);
}

export function shortAddress(addr: string, chars = 4): string {
  if (!addr || addr.length <= chars * 2 + 3) return addr;
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`;
}

export function formatDate(unixSeconds: bigint | number, locale?: string): string {
  const n = typeof unixSeconds === "bigint" ? Number(unixSeconds) : unixSeconds;
  if (!n) return "—";
  return new Date(n * 1000).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Descriptions are displayed exactly as recorded on-chain. A few early demo
// invoices carry placeholder text (e.g. "test invoice from bot") in the
// immutable contract; we deliberately do NOT reword them into nicer copy in
// the UI — what the contract recorded is what users see.
export function humanizeDescription(desc?: string | null): string {
  return desc ?? "";
}

// ── Fiat estimates (#258) ────────────────────────────────────────────────────
// A token amount can be shown with an approximate fiat value ("about ₦152,000")
// from the shared exchange-rate provider (lib/exchange-rates.ts). It is always
// labelled as an estimate with the rate's age, and nothing is shown when there
// is no real rate: a static fallback has no fetch time, so it never qualifies.

export type FiatRate = {
  /** 1 token = `rate` units of `quote`. */
  rate: number;
  /** ISO 4217 code of the fiat currency, e.g. "NGN". */
  quote: string;
  /** Epoch ms when the rate was fetched; 0 for a static fallback. */
  fetchedAt: number;
};

export type FiatEstimate = {
  /** Formatted fiat amount, e.g. "₦152,340.00". */
  amount: string;
  /** Human rate age, e.g. "5 min ago". */
  age: string;
  /** Full visible label, e.g. "about ₦152,340.00". */
  text: string;
};

const MINUTE_MS = 60_000;

/** How old a rate is, in words; null when there is no fetch time. */
export function formatRateAge(
  fetchedAt: number,
  now: number = Date.now(),
): string | null {
  if (!Number.isFinite(fetchedAt) || fetchedAt <= 0) return null;
  const minutes = Math.floor(Math.max(0, now - fetchedAt) / MINUTE_MS);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return `${Math.floor(hours / 24)} d ago`;
}

/**
 * Approximate fiat value of a token amount, or null when no usable rate is
 * available (missing, non-positive, without a fetch time, or an unknown
 * currency code).
 */
export function formatFiatEstimate(
  amount: bigint,
  decimals: number,
  rate: FiatRate | null | undefined,
  options: { now?: number; locale?: string } = {},
): FiatEstimate | null {
  if (!rate || !Number.isFinite(rate.rate) || rate.rate <= 0) return null;
  const age = formatRateAge(rate.fetchedAt, options.now);
  if (!age) return null;
  const human = Number(fromBaseUnits(amount, decimals));
  if (!Number.isFinite(human)) return null;
  let formatted: string;
  try {
    formatted = new Intl.NumberFormat(options.locale ?? "en-NG", {
      style: "currency",
      currency: rate.quote,
    }).format(human * rate.rate);
  } catch {
    return null;
  }
  return { amount: formatted, age, text: `about ${formatted}` };
}
