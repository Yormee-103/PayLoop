// Multi-select on the history page (#261): pick several invoices, then copy
// reminder messages for them or download them as CSV.
//
// Selection is a set of invoice ids. "Select all" works on the invoices the
// current filters show, and every action uses only selected invoices that are
// still visible, so a filter change never acts on rows the user cannot see.
// Pure (no React) so the logic is unit-tested directly.

import { toCsv, type CsvCell } from "./csv.ts";
import { formatAmount, humanizeDescription } from "./format.ts";
import { buildReminder, type ReminderToken } from "./reminders.ts";
import type { Invoice } from "./contract";

export type Selection = ReadonlySet<string>;

export function toggleSelected(selection: Selection, id: string): Set<string> {
  const next = new Set(selection);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

export type SelectAllState = "none" | "some" | "all";

/** How much of the visible list is selected (drives the header checkbox). */
export function selectAllState(
  visibleIds: readonly string[],
  selection: Selection,
): SelectAllState {
  if (visibleIds.length === 0) return "none";
  const count = visibleIds.filter((id) => selection.has(id)).length;
  if (count === 0) return "none";
  return count === visibleIds.length ? "all" : "some";
}

/**
 * Header checkbox: selects every visible invoice, or clears the visible ones
 * when they are all selected already. Hidden selections are left alone.
 */
export function toggleSelectAll(
  visibleIds: readonly string[],
  selection: Selection,
): Set<string> {
  const next = new Set(selection);
  if (selectAllState(visibleIds, selection) === "all") {
    for (const id of visibleIds) next.delete(id);
  } else {
    for (const id of visibleIds) next.add(id);
  }
  return next;
}

/** Selected invoices that the current filters show, in list order. */
export function selectedVisible<T extends { id: string }>(
  visible: readonly T[],
  selection: Selection,
): T[] {
  return visible.filter((item) => selection.has(item.id));
}

type TokenLookup = (tokenId: string) => ReminderToken;

/**
 * Reminder text for every selected invoice that can still be chased: unpaid
 * and issued by the connected wallet. Returns the messages and how many
 * selected invoices were skipped.
 */
export function buildReminderMessages(
  invoices: readonly Invoice[],
  address: string,
  tokenFor: TokenLookup,
  origin?: string,
): { text: string; included: number; skipped: number } {
  const chaseable = invoices.filter(
    (inv) => inv.status === "Pending" && inv.freelancer === address,
  );
  const text = chaseable
    .map((inv) => buildReminder(inv, origin, tokenFor(inv.token)))
    .join("\n\n");
  return {
    text,
    included: chaseable.length,
    skipped: invoices.length - chaseable.length,
  };
}

export const SELECTED_CSV_HEADER = [
  "invoice_id",
  "status",
  "role",
  "counterparty",
  "amount",
  "token_symbol",
  "token_id",
  "description",
  "created_at_utc",
  "due_date_utc",
  "paid_at_utc",
] as const;

function isoDate(unixSeconds: bigint): string {
  return unixSeconds > 0n
    ? new Date(Number(unixSeconds) * 1000).toISOString()
    : "";
}

/**
 * CSV for the selected invoices via the shared CSV utility, which quotes every
 * cell and neutralises spreadsheet formulas (a description starting with "="
 * is written as "'=...").
 */
export function buildSelectedCsv(
  invoices: readonly Invoice[],
  address: string,
  tokenFor: TokenLookup,
): string {
  const rows: CsvCell[][] = invoices.map((inv) => {
    const isFreelancer = inv.freelancer === address;
    const token = tokenFor(inv.token);
    return [
      inv.id,
      inv.status,
      isFreelancer ? "freelancer" : "client",
      isFreelancer ? inv.client : inv.freelancer,
      formatAmount(inv.amount, token.decimals, "en-US"),
      token.symbol,
      inv.token,
      humanizeDescription(inv.description),
      isoDate(inv.createdAt),
      isoDate(inv.dueDate),
      isoDate(inv.paidAt),
    ];
  });
  return toCsv([[...SELECTED_CSV_HEADER], ...rows]);
}
