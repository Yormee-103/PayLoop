// Recovery for a transaction whose confirmation polling timed out (#259).
//
// A timeout says nothing about the outcome: the transaction may still land.
// The UI keeps its hash, blocks a second submission (which could create or pay
// twice) and lets the user ask the network again. This module turns one
// `getTransaction` answer into a decision the UI can act on. It takes the RPC
// call as a parameter so it is testable without a network.

import { rpc, scValToNative } from "@stellar/stellar-sdk";
import { failedTransactionError, type PayLoopError } from "./errors";

export type TransactionCheck =
  /** Included and succeeded. `returnValue` is the decoded contract result. */
  | { status: "SUCCESS"; hash: string; returnValue: unknown }
  /** Included and failed: nothing changed on chain. Safe to try again. */
  | { status: "FAILED"; hash: string; error: PayLoopError }
  /**
   * Not found, and the network has closed a ledger after the transaction's
   * time bound, so it can never be included. Safe to try again.
   */
  | { status: "EXPIRED"; hash: string }
  /**
   * Still unknown: not found yet (and may still land), or the network could
   * not be reached. Resubmitting stays blocked.
   */
  | { status: "PENDING"; hash: string; unreachable: boolean };

type GetTransaction = (hash: string) => Promise<rpc.Api.GetTransactionResponse>;

/** True when `check` settles the outcome, so the form may be used again. */
export function isResolved(check: TransactionCheck): boolean {
  return check.status !== "PENDING";
}

export async function checkTransactionStatus(
  hash: string,
  getTransaction: GetTransaction,
  options: { validUntil?: number | null } = {},
): Promise<TransactionCheck> {
  let response: rpc.Api.GetTransactionResponse;
  try {
    response = await getTransaction(hash);
  } catch {
    return { status: "PENDING", hash, unreachable: true };
  }

  if (response.status === rpc.Api.GetTransactionStatus.SUCCESS) {
    return {
      status: "SUCCESS",
      hash,
      returnValue: response.returnValue
        ? scValToNative(response.returnValue)
        : null,
    };
  }
  if (response.status === rpc.Api.GetTransactionStatus.FAILED) {
    return {
      status: "FAILED",
      hash,
      error: failedTransactionError(response.resultXdr, hash),
    };
  }

  // NOT_FOUND. Ledger time, not the browser clock, decides whether the time
  // bound has passed: a skewed local clock must never unblock a resubmit.
  const validUntil = options.validUntil;
  if (
    typeof validUntil === "number" &&
    validUntil > 0 &&
    Number(response.latestLedgerCloseTime) > validUntil
  ) {
    return { status: "EXPIRED", hash };
  }
  return { status: "PENDING", hash, unreachable: false };
}
