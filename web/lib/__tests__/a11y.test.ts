// @vitest-environment jsdom
// Automated accessibility regression checks for the core wallet/invoice UI (#283).
import { createElement as h, type ReactNode } from "react";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";
import * as matchers from "vitest-axe/matchers";

expect.extend(matchers);

// next/link needs a router context that is irrelevant to markup-level checks.
vi.mock("next/link", () => ({
  default: ({ children, ...rest }: { children: ReactNode; href?: string }) =>
    h("a", rest, children),
}));
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));

vi.mock("@/components/WalletProvider", () => ({
  useWallet: () => ({
    address: "GDZTJBC5MUZLNIISHKJC45WGLSEC3QUYHH7BXBPSNYWOK2YG3SFATUA7",
    walletName: "Freighter",
    connecting: false,
    disconnect: () => {},
    clearError: () => {},
    openWalletPicker: () => {},
    wrongNetwork: false,
    pickerOpen: true,
    closeWalletPicker: () => {},
    connect: async () => true,
    walletId: "freighter",
    error: null,
  }),
}));
vi.mock("@/components/ThemeProvider", () => ({
  useTheme: () => ({ theme: "dark", toggle: () => {} }),
}));
vi.mock("@/lib/use-token-meta", () => ({
  useTokenMeta: () => ({ symbol: "USDC", decimals: 7 }),
}));

import { InvoiceCard } from "@/components/InvoiceCard";
import { Modal } from "@/components/Modal";
import { Navbar } from "@/components/Navbar";
import { WalletPicker } from "@/components/WalletPicker";

// Known limitations are documented here rather than silently suppressed:
//  - jsdom has no layout engine, so axe cannot compute colour contrast; that is
//    covered by the manual script in docs/ACCESSIBILITY.md.
// No other rules are disabled; a new violation fails the build.
const axeOptions = {
  rules: { "color-contrast": { enabled: false } },
};

const invoice = {
  id: "1",
  freelancer: "GDZTJBC5MUZLNIISHKJC45WGLSEC3QUYHH7BXBPSNYWOK2YG3SFATUA7",
  client: "GDT2Q2ZLNR4ZJT3BHMPX4TSOZQKTFYRPJKD3VRO4SZM7YSJQ2Y2XZQFY",
  token: "CA3DMMHKAEV555MKWZB5AFXWB6LVZRETYNUO5ZCFGSENQOC7A2FL5HNU",
  amount: 1_000_5000000n,
  description: "Design work",
  dueDate: 0n,
  status: "Pending",
  createdAt: 0n,
  paidAt: 0n,
};

afterEach(cleanup);

describe("core component accessibility", () => {
  it("Modal exposes a labelled dialog", async () => {
    const { container } = render(
      h(
        "main",
        null,
        h(
          Modal,
          { open: true, onClose: () => {}, label: "Test dialog" },
          h("p", null, "Dialog content"),
        ),
      ),
    );
    expect(await axe(container, axeOptions)).toHaveNoViolations();
  });

  it("WalletPicker lists connectable wallets", async () => {
    const { container } = render(h("main", null, h(WalletPicker)));
    expect(await axe(container, axeOptions)).toHaveNoViolations();
  });

  it("InvoiceCard keeps amount and status labelled", async () => {
    const { container } = render(
      h("main", null, h(InvoiceCard, { invoice, role: "freelancer" })),
    );
    expect(await axe(container, axeOptions)).toHaveNoViolations();
  });

  it("Navbar exposes navigation landmarks", async () => {
    const { container } = render(h("main", null, h(Navbar)));
    expect(await axe(container, axeOptions)).toHaveNoViolations();
  });
});
