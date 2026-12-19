// @vitest-environment jsdom
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// #258 — TokenAmount adds an estimate only when the setting is on and a real
// rate is available.

const getExchangeRate = vi.fn();
vi.mock("@/lib/exchange-rates", () => ({
  getExchangeRate: (...args: unknown[]) => getExchangeRate(...args),
}));
vi.mock("@/lib/use-token-meta", () => ({
  useTokenMeta: () => ({ symbol: "USDC", decimals: 7 }),
}));

import { TokenAmount } from "./TokenAmount";
import { FIAT_PREFERENCE_STORAGE_KEY } from "@/lib/fiat-preference";

const flush = () => act(() => Promise.resolve());

describe("TokenAmount fiat estimate", () => {
  beforeEach(() => {
    getExchangeRate.mockReset();
    window.localStorage.clear();
  });
  afterEach(() => window.localStorage.clear());

  it("shows only the token amount while the setting is off", async () => {
    render(<TokenAmount amount={100_0000000n} />);
    await flush();
    expect(screen.getByText(/100/).textContent).toContain("USDC");
    expect(screen.queryByTestId("fiat-estimate")).toBeNull();
    expect(getExchangeRate).not.toHaveBeenCalled();
  });

  it("adds a labelled estimate with the rate age when the setting is on", async () => {
    window.localStorage.setItem(FIAT_PREFERENCE_STORAGE_KEY, "on");
    getExchangeRate.mockResolvedValue({
      base: "USDC",
      quote: "NGN",
      rate: 1500,
      source: "open-er-api",
      fetchedAt: Date.now() - 3 * 60_000,
      stale: false,
    });

    render(<TokenAmount amount={100_0000000n} />);
    await flush();
    await flush();

    const estimate = await screen.findByTestId("fiat-estimate");
    expect(getExchangeRate).toHaveBeenCalledWith("USDC", "NGN");
    expect(estimate.textContent).toMatch(/about .*150,000\.00/);
    expect(estimate.textContent).toContain("estimate");
    expect(estimate.textContent).toContain("3 min ago");
  });

  it("shows no figure when the rate cannot be fetched", async () => {
    window.localStorage.setItem(FIAT_PREFERENCE_STORAGE_KEY, "on");
    getExchangeRate.mockRejectedValue(new Error("offline"));

    render(<TokenAmount amount={100_0000000n} />);
    await flush();
    await flush();

    expect(screen.queryByTestId("fiat-estimate")).toBeNull();
  });

  it("shows no figure for a static fallback rate", async () => {
    window.localStorage.setItem(FIAT_PREFERENCE_STORAGE_KEY, "on");
    getExchangeRate.mockResolvedValue({
      base: "USDC",
      quote: "NGN",
      rate: 1500,
      source: "fallback-reference",
      fetchedAt: 0,
      stale: true,
    });

    render(<TokenAmount amount={100_0000000n} />);
    await flush();
    await flush();

    expect(screen.queryByTestId("fiat-estimate")).toBeNull();
  });

  it("lets a caller opt one amount out of the estimate", async () => {
    window.localStorage.setItem(FIAT_PREFERENCE_STORAGE_KEY, "on");
    render(<TokenAmount amount={100_0000000n} fiat={false} />);
    await flush();
    expect(getExchangeRate).not.toHaveBeenCalled();
  });
});
