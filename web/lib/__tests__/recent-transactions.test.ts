import { describe, expect, it } from "vitest";
import {
  RECENT_TX_LIMIT,
  RECENT_TX_STORAGE_KEY,
  addRecentTransaction,
  clearRecentTransactions,
  describeRecentTransaction,
  readRecentTransactions,
} from "../recent-transactions";

// #260 — recent transactions kept for the active wallet only.

const ALICE = "GALICE";
const BOB = "GBOB";
const hash = (n: number) => n.toString(16).padStart(64, "0");

function memoryStore() {
  const values = new Map<string, string>();
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  };
}

function throwingStore() {
  const fail = () => {
    throw new Error("SecurityError");
  };
  return { getItem: fail, setItem: fail, removeItem: fail };
}

describe("recent transactions", () => {
  it("adds entries newest first, for creates and payments", () => {
    const store = memoryStore();
    addRecentTransaction(
      ALICE,
      { hash: hash(1), kind: "create", invoiceId: "7", at: 1 },
      store,
    );
    const list = addRecentTransaction(
      ALICE,
      { hash: hash(2), kind: "pay", invoiceId: "7", at: 2 },
      store,
    );

    expect(list.map((tx) => tx.kind)).toEqual(["pay", "create"]);
    expect(readRecentTransactions(ALICE, store)).toEqual(list);
    expect(describeRecentTransaction(list[0])).toBe("Paid invoice #7");
    expect(describeRecentTransaction(list[1])).toBe("Created invoice #7");
  });

  it(`keeps at most ${RECENT_TX_LIMIT} entries`, () => {
    const store = memoryStore();
    for (let i = 1; i <= RECENT_TX_LIMIT + 5; i++) {
      addRecentTransaction(ALICE, { hash: hash(i), kind: "pay", at: i }, store);
    }
    const list = readRecentTransactions(ALICE, store);
    expect(list).toHaveLength(RECENT_TX_LIMIT);
    expect(list[0].hash).toBe(hash(RECENT_TX_LIMIT + 5));
  });

  it("moves a repeated hash to the top instead of duplicating it", () => {
    const store = memoryStore();
    addRecentTransaction(
      ALICE,
      { hash: hash(1), kind: "create", at: 1 },
      store,
    );
    addRecentTransaction(
      ALICE,
      { hash: hash(2), kind: "create", at: 2 },
      store,
    );
    const list = addRecentTransaction(
      ALICE,
      { hash: hash(1), kind: "create", invoiceId: "9", at: 3 },
      store,
    );
    expect(list.map((tx) => tx.hash)).toEqual([hash(1), hash(2)]);
    expect(list[0].invoiceId).toBe("9");
  });

  it("stores no address other than the active one", () => {
    const store = memoryStore();
    addRecentTransaction(ALICE, { hash: hash(1), kind: "pay" }, store);
    addRecentTransaction(BOB, { hash: hash(2), kind: "pay" }, store);

    const raw = store.values.get(RECENT_TX_STORAGE_KEY) ?? "";
    expect(raw).toContain(BOB);
    expect(raw).not.toContain(ALICE);
    expect(readRecentTransactions(ALICE, store)).toEqual([]);
    expect(readRecentTransactions(BOB, store)).toHaveLength(1);
  });

  it("returns nothing without an active wallet and ignores invalid hashes", () => {
    const store = memoryStore();
    expect(
      addRecentTransaction(null, { hash: hash(1), kind: "pay" }, store),
    ).toEqual([]);
    expect(
      addRecentTransaction(ALICE, { hash: "not-a-hash", kind: "pay" }, store),
    ).toEqual([]);
    expect(store.values.size).toBe(0);
  });

  it("clears the list", () => {
    const store = memoryStore();
    addRecentTransaction(ALICE, { hash: hash(1), kind: "pay" }, store);
    clearRecentTransactions(store);
    expect(readRecentTransactions(ALICE, store)).toEqual([]);
  });

  it("guards storage that throws or holds corrupt data", () => {
    const blocked = throwingStore();
    expect(readRecentTransactions(ALICE, blocked)).toEqual([]);
    expect(
      addRecentTransaction(ALICE, { hash: hash(1), kind: "pay" }, blocked),
    ).toHaveLength(1);
    expect(() => clearRecentTransactions(blocked)).not.toThrow();

    const corrupt = memoryStore();
    corrupt.values.set(RECENT_TX_STORAGE_KEY, "{not json");
    expect(readRecentTransactions(ALICE, corrupt)).toEqual([]);
    corrupt.values.set(
      RECENT_TX_STORAGE_KEY,
      JSON.stringify({ owner: ALICE, items: [{ hash: "x" }, null] }),
    );
    expect(readRecentTransactions(ALICE, corrupt)).toEqual([]);
  });
});
