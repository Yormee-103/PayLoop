import { describe, expect, it } from "vitest";
import { parseAmount, toBaseUnits } from "./format.ts";

// Issue #6: the amount input accepted values that Number() liked but BigInt() could not take, and
// values that round to zero base units. Every case the issue lists is covered here.

const DECIMALS = 7; // the token's precision in this app

describe("parseAmount", () => {
  it("accepts plain decimal amounts and converts them to base units", () => {
    expect(parseAmount("1", DECIMALS)).toEqual({
      ok: true,
      value: 10_000_000n,
    });
    expect(parseAmount("0.5", DECIMALS)).toEqual({
      ok: true,
      value: 5_000_000n,
    });
    expect(parseAmount("12.3456789", DECIMALS)).toEqual({
      ok: true,
      value: 123_456_789n,
    });
    expect(parseAmount("0.0000001", DECIMALS)).toEqual({ ok: true, value: 1n });
  });

  it("rejects the exponent form that used to crash BigInt", () => {
    const out = parseAmount("1e3", DECIMALS);
    expect(out.ok).toBe(false);
  });

  it("rejects Infinity", () => {
    expect(parseAmount("Infinity", DECIMALS).ok).toBe(false);
  });

  it("rejects a numeric separator", () => {
    expect(parseAmount("1_000", DECIMALS).ok).toBe(false);
  });

  it("rejects hexadecimal instead of silently reading it as 16", () => {
    expect(parseAmount("0x10", DECIMALS).ok).toBe(false);
  });

  it("rejects more decimals than the token has, instead of truncating", () => {
    // "1.123456789" used to lose the last two digits silently.
    expect(parseAmount("1.123456789", DECIMALS).ok).toBe(false);
    // exactly the number of decimals is fine
    expect(parseAmount("1.1234567", DECIMALS)).toEqual({
      ok: true,
      value: 11_234_567n,
    });
  });

  it("rejects an amount that is finer than the token's precision", () => {
    // "0.00000001" has 8 decimals on a 7-decimal token: it is refused before it can round to zero.
    const out = parseAmount("0.00000001", DECIMALS);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error).toContain("decimals");
  });

  it("rejects an amount that rounds to zero base units", () => {
    // "0.00" is a well-formed decimal amount that converts to 0 base units, which the contract
    // would answer with InvalidAmount. The minimum is one base unit.
    const out = parseAmount("0.00", 2);
    expect(out.ok).toBe(false);
    if (!out.ok) expect(out.error).toContain("smallest amount");
  });

  it("rejects zero, empty and signed input", () => {
    expect(parseAmount("0", DECIMALS).ok).toBe(false);
    expect(parseAmount("0.0", DECIMALS).ok).toBe(false);
    expect(parseAmount("", DECIMALS).ok).toBe(false);
    expect(parseAmount("   ", DECIMALS).ok).toBe(false);
    expect(parseAmount("-5", DECIMALS).ok).toBe(false);
    expect(parseAmount("+5", DECIMALS).ok).toBe(false);
  });

  it("rejects a trailing dot and a bare dot", () => {
    expect(parseAmount("1.", DECIMALS).ok).toBe(false);
    expect(parseAmount(".", DECIMALS).ok).toBe(false);
    expect(parseAmount(".5", DECIMALS).ok).toBe(false);
  });

  it("treats the smallest amount as one base unit", () => {
    const one = parseAmount("0.0000001", DECIMALS);
    expect(one.ok).toBe(true);
    if (one.ok) expect(one.value).toBe(1n);
  });
});

describe("toBaseUnits", () => {
  it("still converts valid amounts as before", () => {
    expect(toBaseUnits("1", DECIMALS)).toBe(10_000_000n);
    expect(toBaseUnits("0.0000001", DECIMALS)).toBe(1n);
    expect(toBaseUnits("", DECIMALS)).toBe(0n);
  });

  it("throws a clear error instead of a SyntaxError for the exponent form", () => {
    expect(() => toBaseUnits("1e3", DECIMALS)).toThrow(RangeError);
    expect(() => toBaseUnits("1e3", DECIMALS)).toThrow(
      /not a plain decimal amount/,
    );
    // and it is not a SyntaxError any more
    try {
      toBaseUnits("1e3", DECIMALS);
    } catch (error) {
      expect(error).not.toBeInstanceOf(SyntaxError);
    }
  });
});
