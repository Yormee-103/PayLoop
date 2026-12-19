// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { TxErrorAlert } from "@/components/TxErrorAlert";
import { describeError, timeoutError, type ErrorView } from "../errors";
import type { TransactionCheck } from "../tx-recovery";
import {
  STILL_PENDING_NOTE,
  usePendingTransaction,
  type Checker,
} from "../use-pending-transaction";

// #259 — simulated timeout: the submit stays blocked until a re-check settles
// the outcome, the way the create and pay pages use the hook.

const HASH = "c".repeat(64);

function Form({
  submit,
  checker,
}: {
  submit: () => Promise<string>;
  checker: Checker;
}) {
  const pending = usePendingTransaction();
  const [error, setError] = useState<ErrorView | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function onSubmit() {
    if (pending.blocked) return;
    try {
      setDone(await submit());
    } catch (e) {
      const view = describeError(e);
      setError(view);
      pending.track(view);
    }
  }

  async function recheck() {
    const check = await pending.recheck(checker);
    if (check?.status === "SUCCESS") {
      setError(null);
      setDone(check.hash);
    }
  }

  return (
    <div>
      <button type="button" onClick={onSubmit} disabled={pending.blocked}>
        Submit
      </button>
      {error && (
        <TxErrorAlert
          view={error}
          onRecheck={pending.pending ? recheck : undefined}
          checking={pending.pending?.checking ?? false}
          note={pending.pending?.note ?? null}
        />
      )}
      {done && <p>Confirmed {done}</p>}
    </div>
  );
}

const submitButton = () =>
  screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement;

describe("timed-out submission", () => {
  it("blocks resubmission until a re-check confirms the transaction", async () => {
    const submit = vi
      .fn()
      .mockRejectedValue(timeoutError(HASH, undefined, 1_060));
    const checks: TransactionCheck[] = [
      { status: "PENDING", hash: HASH, unreachable: false },
      { status: "SUCCESS", hash: HASH, returnValue: 7n },
    ];
    const checker = vi.fn(async () => checks.shift()!);

    render(<Form submit={submit} checker={checker} />);
    await act(async () => fireEvent.click(submitButton()));

    // Timed out: hash shown, form blocked.
    expect(screen.getByTestId("pending-tx-hash").getAttribute("title")).toBe(
      HASH,
    );
    expect(submitButton().disabled).toBe(true);
    fireEvent.click(submitButton());
    expect(submit).toHaveBeenCalledTimes(1);

    // First re-check: still unknown, still blocked, the UI says so.
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Check again" })),
    );
    expect(checker).toHaveBeenCalledWith(HASH, 1_060);
    expect(screen.getByText(STILL_PENDING_NOTE)).toBeTruthy();
    expect(submitButton().disabled).toBe(true);

    // Second re-check: confirmed, the UI updates and the form is usable again.
    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Check again" })),
    );
    expect(screen.getByText(`Confirmed ${HASH}`)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Check again" })).toBeNull();
    expect(submitButton().disabled).toBe(false);
  });

  it("unblocks after the transaction expired without landing", async () => {
    const submit = vi
      .fn()
      .mockRejectedValue(timeoutError(HASH, undefined, 1_060));
    const checker = vi.fn(async (): Promise<TransactionCheck> => ({
      status: "EXPIRED",
      hash: HASH,
    }));

    render(<Form submit={submit} checker={checker} />);
    await act(async () => fireEvent.click(submitButton()));
    expect(submitButton().disabled).toBe(true);

    await act(async () =>
      fireEvent.click(screen.getByRole("button", { name: "Check again" })),
    );
    expect(submitButton().disabled).toBe(false);
  });

  it("does not block for errors where nothing was sent", async () => {
    const submit = vi.fn().mockRejectedValue(new Error("Failed to fetch"));
    render(<Form submit={submit} checker={vi.fn()} />);
    await act(async () => fireEvent.click(submitButton()));
    expect(submitButton().disabled).toBe(false);
    expect(screen.queryByRole("button", { name: "Check again" })).toBeNull();
  });
});
