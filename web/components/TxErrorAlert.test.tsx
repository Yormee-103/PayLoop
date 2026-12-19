// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { TxErrorAlert } from "./TxErrorAlert";
import { describeError, timeoutError } from "@/lib/errors";

// #259 — the timeout state shows the hash, an explorer link and "Check again".

const HASH = "b".repeat(64);

describe("TxErrorAlert for an unconfirmed transaction", () => {
  const view = describeError(timeoutError(HASH, undefined, 1_060));

  it("shows the hash, an explorer link and a Check again action", () => {
    const onRecheck = vi.fn();
    render(<TxErrorAlert view={view} onRecheck={onRecheck} />);

    expect(screen.getByTestId("pending-tx-hash").getAttribute("title")).toBe(
      HASH,
    );
    const link = screen.getByRole("link", { name: /check on the explorer/i });
    expect(link.getAttribute("href")).toContain(HASH);
    expect(screen.getByText(/new submissions are paused/i)).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Check again" }));
    expect(onRecheck).toHaveBeenCalledTimes(1);
  });

  it("disables the action while a check is running and shows its result", () => {
    render(
      <TxErrorAlert
        view={view}
        onRecheck={vi.fn()}
        checking
        note="Still not confirmed."
      />,
    );
    expect(
      (screen.getByRole("button", { name: /checking/i }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.getByText("Still not confirmed.")).toBeTruthy();
  });

  it("is a plain error without the recovery controls when nothing is pending", () => {
    render(<TxErrorAlert view={describeError(new Error("boom"))} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("alert")).toBeTruthy();
  });
});
