import { describe, expect, it } from "vitest";
import { formatFiatEstimate, formatRateAge } from "../format";

// #258 — approximate fiat value next to token amounts.

const NOW = Date.UTC(2026, 5, 1, 12, 0, 0);
const MIN = 60_000;
const rate = (
  overrides: Partial<{ rate: number; quote: string; fetchedAt: number }> = {},
) => ({
  rate: 1500,
  quote: "NGN",
  fetchedAt: NOW - 5 * MIN,
  ...overrides,
});

describe("formatRateAge", () => {
  it.each([
    [NOW - 10_000, "just now"],
    [NOW - 5 * MIN, "5 min ago"],
    [NOW - 59 * MIN, "59 min ago"],
    [NOW - 3 * 60 * MIN, "3 h ago"],
    [NOW - 2 * 24 * 60 * MIN, "2 d ago"],
  ])("describes a rate fetched at %s as %s", (fetchedAt, expected) => {
    expect(formatRateAge(fetchedAt, NOW)).toBe(expected);
  });

  it("treats a clock skewed into the future as just fetched", () => {
    expect(formatRateAge(NOW + 5 * MIN, NOW)).toBe("just now");
  });

  it("returns null when there is no fetch time (static fallback)", () => {
    expect(formatRateAge(0, NOW)).toBeNull();
    expect(formatRateAge(Number.NaN, NOW)).toBeNull();
  });
});

describe("formatFiatEstimate", () => {
  it("converts the token amount at the rate and labels it as approximate", () => {
    // 100 USDC (7 decimals) at 1,500 NGN per USDC.
    const estimate = formatFiatEstimate(100_0000000n, 7, rate(), { now: NOW });
    expect(estimate).not.toBeNull();
    expect(estimate!.amount).toMatch(/150,000\.00/);
    expect(estimate!.amount).toMatch(/₦|NGN/);
    expect(estimate!.text).toBe(`about ${estimate!.amount}`);
    expect(estimate!.age).toBe("5 min ago");
  });

  it("uses the token's own decimals", () => {
    const estimate = formatFiatEstimate(250n, 2, rate({ rate: 2 }), {
      now: NOW,
    });
    expect(estimate!.amount).toMatch(/5\.00/);
  });

  it.each([
    ["missing", null],
    ["undefined", undefined],
    ["zero", rate({ rate: 0 })],
    ["negative", rate({ rate: -1 })],
    ["not a number", rate({ rate: Number.NaN })],
    ["a static fallback with no fetch time", rate({ fetchedAt: 0 })],
    ["an unknown currency code", rate({ quote: "NOT-A-CODE" })],
  ])("shows no figure when the rate is %s", (_label, value) => {
    expect(formatFiatEstimate(100_0000000n, 7, value, { now: NOW })).toBeNull();
  });
});
