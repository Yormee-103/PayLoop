import { describe, expect, it, vi } from "vitest";
import { nativeToScVal, rpc } from "@stellar/stellar-sdk";
import { checkTransactionStatus, isResolved } from "../tx-recovery";

// #259 — what one re-check of a timed-out transaction means for the UI.

const HASH = "a".repeat(64);
const S = rpc.Api.GetTransactionStatus;

function response(
  status: rpc.Api.GetTransactionStatus,
  extra: Record<string, unknown> = {},
) {
  return vi.fn().mockResolvedValue({
    status,
    latestLedger: 100,
    latestLedgerCloseTime: 1_000,
    oldestLedger: 1,
    oldestLedgerCloseTime: 1,
    ...extra,
  }) as unknown as (hash: string) => Promise<rpc.Api.GetTransactionResponse>;
}

describe("checkTransactionStatus", () => {
  it("reports a confirmed transaction with its decoded return value", async () => {
    const getTransaction = response(S.SUCCESS, {
      returnValue: nativeToScVal(42n, { type: "u64" }),
    });

    const check = await checkTransactionStatus(HASH, getTransaction);

    expect(getTransaction).toHaveBeenCalledWith(HASH);
    expect(check).toEqual({ status: "SUCCESS", hash: HASH, returnValue: 42n });
    expect(isResolved(check)).toBe(true);
  });

  it("reports an on-chain failure as TX_FAILED with the hash", async () => {
    const check = await checkTransactionStatus(HASH, response(S.FAILED));

    expect(check.status).toBe("FAILED");
    if (check.status !== "FAILED") throw new Error("unreachable");
    expect(check.error.code).toBe("TX_FAILED");
    expect(check.error.txHash).toBe(HASH);
    expect(isResolved(check)).toBe(true);
  });

  it("keeps a not-yet-found transaction pending while it can still land", async () => {
    // Ledger time 1,000 is before the time bound 1,060.
    const check = await checkTransactionStatus(HASH, response(S.NOT_FOUND), {
      validUntil: 1_060,
    });

    expect(check).toEqual({
      status: "PENDING",
      hash: HASH,
      unreachable: false,
    });
    expect(isResolved(check)).toBe(false);
  });

  it("resolves as EXPIRED once a ledger closed after the time bound", async () => {
    const check = await checkTransactionStatus(
      HASH,
      response(S.NOT_FOUND, { latestLedgerCloseTime: 1_061 }),
      { validUntil: 1_060 },
    );

    expect(check).toEqual({ status: "EXPIRED", hash: HASH });
    expect(isResolved(check)).toBe(true);
  });

  it("never expires without a known time bound", async () => {
    const check = await checkTransactionStatus(
      HASH,
      response(S.NOT_FOUND, { latestLedgerCloseTime: 9_999_999 }),
    );
    expect(check.status).toBe("PENDING");
  });

  it("stays pending (unreachable) when the network cannot be reached", async () => {
    const getTransaction = vi
      .fn()
      .mockRejectedValue(new Error("Failed to fetch"));

    const check = await checkTransactionStatus(HASH, getTransaction);

    expect(check).toEqual({ status: "PENDING", hash: HASH, unreachable: true });
  });
});
