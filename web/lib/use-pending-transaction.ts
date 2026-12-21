"use client";

import { useCallback, useRef, useState } from "react";
import type { ErrorView } from "./errors";
import type { TransactionCheck } from "./tx-recovery";

// Tracks a transaction whose confirmation timed out (#259). While one is
// pending the form must not submit again: the first attempt may still land,
// and a second would create or pay twice. `recheck` asks the network once and
// clears the pending state only when the outcome is settled.

export type PendingTransaction = {
  hash: string;
  validUntil: number | null;
  checking: boolean;
  /** Result of the last re-check that did not settle the outcome. */
  note: string | null;
};

export type Checker = (
  hash: string,
  validUntil: number | null,
) => Promise<TransactionCheck>;

export const STILL_PENDING_NOTE =
  "Still not confirmed. It may yet go through, so new submissions stay paused.";
export const UNREACHABLE_NOTE =
  "We couldn't reach the network to check. Try again in a moment.";

export function usePendingTransaction() {
  const [pending, setPending] = useState<PendingTransaction | null>(null);
  // Guards against double clicks firing two checks at once.
  const inFlight = useRef(false);

  /** Starts tracking when `view` is an unconfirmed transaction with a hash. */
  const track = useCallback((view: ErrorView): boolean => {
    if (!view.unconfirmed || !view.txHash) return false;
    setPending({
      hash: view.txHash,
      validUntil: view.validUntil,
      checking: false,
      note: null,
    });
    return true;
  }, []);

  const recheck = useCallback(
    async (checker: Checker): Promise<TransactionCheck | null> => {
      if (!pending || inFlight.current) return null;
      inFlight.current = true;
      setPending((current) =>
        current ? { ...current, checking: true, note: null } : current,
      );
      try {
        const result = await checker(pending.hash, pending.validUntil);
        if (result.status === "PENDING") {
          setPending((current) =>
            current
              ? {
                  ...current,
                  checking: false,
                  note: result.unreachable
                    ? UNREACHABLE_NOTE
                    : STILL_PENDING_NOTE,
                }
              : current,
          );
        } else {
          setPending(null);
        }
        return result;
      } catch {
        setPending((current) =>
          current
            ? { ...current, checking: false, note: UNREACHABLE_NOTE }
            : current,
        );
        return null;
      } finally {
        inFlight.current = false;
      }
    },
    [pending],
  );

  return { pending, blocked: pending !== null, track, recheck };
}
