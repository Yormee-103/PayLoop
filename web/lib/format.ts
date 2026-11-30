import { config } from "./config.ts";

// Token amounts are integers in "stroops" of the token (7 decimals for USDC).
// The UI works in human units; convert at the boundary.

/** Decimal places a human amount may carry, from the token's own precision. */
const AMOUNT_PATTERN = (decimals: number) =>
  new RegExp(`^\\d+(\\.\\d{1,${decimals}})?$`);

export type ParsedAmount =
  { ok: true; value: bigint } | { ok: false; error: string };

/**
 * Parse a human amount into base units, or explain why it cannot be parsed.
 *
 * `Number(x) > 0` is not enough: it accepts "1e3", "Infinity", "0x10" and "1_000", and it accepts
 * "0.00000001" which rounds to zero base units and is then rejected by the contract. Only plain
 * decimal digits are accepted here, at most `decimals` places, and the result must be at least one
 * base unit.
 */
export function parseAmount(
  input: string | number,
  decimals: number = config.tokenDecimals,
): ParsedAmount {
  const raw = typeof input === "number" ? input.toString() : input.trim();
  if (!raw) return { ok: false, error: "Enter an amount." };
  if (!AMOUNT_PATTERN(decimals).test(raw)) {
    return {
      ok: false,
      error: `Enter a plain amount, digits and up to ${decimals} decimals (no exponents, signs or separators).`,
    };
  }
  const value = toBaseUnits(raw, decimals);
  if (value <= 0n) {
    return {
      ok: false,
      error: `The smallest amount is ${fromBaseUnits(1n, decimals)}, the token's base unit.`,
    };
  }
  return { ok: true, value };
}

export function toBaseUnits(
  human: string | number,
  decimals: number = config.tokenDecimals,
): bigint {
  const s = typeof human === "number" ? human.toString() : human.trim();
  if (!s) return 0n;
  const [whole, frac = ""] = s.split(".");
  if (!AMOUNT_PATTERN(decimals).test(s)) {
    // BigInt() raises a bare SyntaxError for "1e3" and friends; say what is wrong instead.
    throw new RangeError(
      `toBaseUnits: "${s}" is not a plain decimal amount with at most ${decimals} decimals.`,
    );
  }
  const fracPadded = (frac + "0".repeat(decimals)).slice(0, decimals);
  const sign = whole.startsWith("-") ? -1n : 1n;
  const wholeAbs = whole.replace("-", "") || "0";
  return (
    sign *
    (BigInt(wholeAbs) * 10n ** BigInt(decimals) + BigInt(fracPadded || "0"))
  );
}

export function fromBaseUnits(
  base: bigint | string | number,
  decimals: number = config.tokenDecimals,
): string {
  const b = typeof base === "bigint" ? base : BigInt(base);
  const divisor = 10n ** BigInt(decimals);
  const whole = b / divisor;
  const frac = (b % divisor)
    .toString()
    .padStart(decimals, "0")
    .replace(/0+$/, "");
  return frac ? `${whole}.${frac}` : whole.toString();
}

// Locale-aware grouping: "en" uses commas, "fr" uses narrow no-break spaces.
export function formatAmount(
  base: bigint | string | number,
  decimals: number = config.tokenDecimals,
  locale: string | undefined = undefined,
): string {
  const human = fromBaseUnits(base, decimals);
  const [whole, frac] = human.split(".");
  const grouped = new Intl.NumberFormat(locale, { useGrouping: true }).format(
    BigInt(whole),
  );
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

export function formatDate(
  unixSeconds: bigint | number,
  locale?: string,
): string {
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
