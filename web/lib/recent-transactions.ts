// Recent transactions for the wallet menu (#260).
//
// After signing, the transaction hash used to vanish once the user navigated
// away. The last RECENT_TX_LIMIT hashes are kept locally so a payment's proof
// is one click away. Only the active wallet's list is stored: writing for a
// different address replaces the previous list, so no other address is ever
// kept. Every storage access is guarded; a blocked or corrupt store just means
// an empty list. Pure, with an injectable store, so it is unit-testable.

export const RECENT_TX_STORAGE_KEY = "payloop.recent-tx";
export const RECENT_TX_LIMIT = 20;

export type RecentTxKind = "create" | "pay";

export type RecentTransaction = {
  hash: string;
  kind: RecentTxKind;
  /** Invoice the transaction created or paid, when known. */
  invoiceId: string | null;
  /** Epoch ms when it was recorded. */
  at: number;
};

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

type StoredList = { owner: string; items: RecentTransaction[] };

const TX_HASH_RE = /^[0-9a-f]{64}$/i;

export function isTxHash(value: unknown): value is string {
  return typeof value === "string" && TX_HASH_RE.test(value);
}

function browserStorage(): StorageLike | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

function isRecentTransaction(value: unknown): value is RecentTransaction {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    isTxHash(v.hash) &&
    (v.kind === "create" || v.kind === "pay") &&
    (v.invoiceId === null || typeof v.invoiceId === "string") &&
    typeof v.at === "number" &&
    Number.isFinite(v.at)
  );
}

function readStored(store: StorageLike | null): StoredList | null {
  if (!store) return null;
  try {
    const raw = store.getItem(RECENT_TX_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredList> | null;
    if (
      !parsed ||
      typeof parsed.owner !== "string" ||
      !Array.isArray(parsed.items)
    ) {
      return null;
    }
    return {
      owner: parsed.owner,
      items: parsed.items.filter(isRecentTransaction).slice(0, RECENT_TX_LIMIT),
    };
  } catch {
    return null;
  }
}

/** The active wallet's recent transactions, newest first. */
export function readRecentTransactions(
  owner: string | null,
  store: StorageLike | null = browserStorage(),
): RecentTransaction[] {
  if (!owner) return [];
  const stored = readStored(store);
  return stored && stored.owner === owner ? stored.items : [];
}

/**
 * Records a transaction for the active wallet and returns the updated list.
 * A hash already in the list moves to the top instead of appearing twice.
 */
export function addRecentTransaction(
  owner: string | null,
  entry: {
    hash: string;
    kind: RecentTxKind;
    invoiceId?: string | null;
    at?: number;
  },
  store: StorageLike | null = browserStorage(),
): RecentTransaction[] {
  const current = readRecentTransactions(owner, store);
  if (!owner || !isTxHash(entry.hash)) return current;
  const item: RecentTransaction = {
    hash: entry.hash.toLowerCase(),
    kind: entry.kind,
    invoiceId: entry.invoiceId ?? null,
    at: entry.at ?? Date.now(),
  };
  const items = [item, ...current.filter((tx) => tx.hash !== item.hash)].slice(
    0,
    RECENT_TX_LIMIT,
  );
  if (store) {
    try {
      store.setItem(RECENT_TX_STORAGE_KEY, JSON.stringify({ owner, items }));
    } catch {
      // Full or blocked storage: the in-memory list still updates.
    }
  }
  return items;
}

export function clearRecentTransactions(
  store: StorageLike | null = browserStorage(),
): void {
  if (!store) return;
  try {
    store.removeItem(RECENT_TX_STORAGE_KEY);
  } catch {
    // Ignore blocked storage.
  }
}

/** Short description for the wallet menu, e.g. "Paid invoice #12". */
export function describeRecentTransaction(tx: RecentTransaction): string {
  const verb = tx.kind === "pay" ? "Paid" : "Created";
  return tx.invoiceId && tx.invoiceId !== "0"
    ? `${verb} invoice #${tx.invoiceId}`
    : `${verb} invoice`;
}
