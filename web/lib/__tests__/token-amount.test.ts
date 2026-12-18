import { describe, expect, it } from "vitest";
import { buildAmountLabel } from "../../components/TokenAmount";

describe("buildAmountLabel", () => {
  it("spells a ticker out letter by letter", () => {
    expect(buildAmountLabel("1,000.50", "USDC")).toBe("1,000.50 U S D C");
  });

  it("leaves the amount unchanged when there is no symbol", () => {
    expect(buildAmountLabel("25", "")).toBe("25");
  });

  it("ignores punctuation in the symbol", () => {
    expect(buildAmountLabel("3.5", "XLM-token")).toBe("3.5 X L M T O K E N");
  });
});
