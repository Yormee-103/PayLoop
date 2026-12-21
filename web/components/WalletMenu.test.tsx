// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WalletMenu } from "./WalletMenu";

// #260 — the wallet menu lists recent transactions with explorer links.

const ADDRESS = "GAEECBB7C5ODFEWEIWFMXRULHJ6YBTFBHEWFBJQPJ3JZJXHZZMDHDKMU";
const HASH = "d".repeat(64);

describe("WalletMenu", () => {
  it("lists recent transactions with explorer links, and clears them", () => {
    const onClear = vi.fn();
    render(
      <WalletMenu
        address={ADDRESS}
        wrongNetwork={false}
        transactions={[
          { hash: HASH, kind: "pay", invoiceId: "12", at: Date.now() },
        ]}
        onClear={onClear}
        onDisconnect={vi.fn()}
      />,
    );

    const toggle = screen.getByRole("button", { name: /GAEE/ });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");

    expect(screen.getByText("Paid invoice #12")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: /explorer/i }).getAttribute("href"),
    ).toContain(HASH);

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("explains the empty list and still offers Disconnect", () => {
    const onDisconnect = vi.fn();
    render(
      <WalletMenu
        address={ADDRESS}
        wrongNetwork={false}
        transactions={[]}
        onClear={vi.fn()}
        onDisconnect={onDisconnect}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /GAEE/ }));
    expect(screen.getByText(/will appear in this list/i)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Disconnect" }));
    expect(onDisconnect).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape", () => {
    render(
      <WalletMenu
        address={ADDRESS}
        wrongNetwork={false}
        transactions={[]}
        onClear={vi.fn()}
        onDisconnect={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /GAEE/ }));
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByText(/recent transactions/i)).toBeNull();
  });
});
