import { describe, expect, it } from "vitest";
import { parseCsv } from "../csv";
import type { Invoice } from "../contract";
import {
  SELECTED_CSV_HEADER,
  buildReminderMessages,
  buildSelectedCsv,
  selectAllState,
  selectedVisible,
  toggleSelectAll,
  toggleSelected,
} from "../history-selection";

// #261 — selecting several invoices on the history page.

const ME = "GME";
const CLIENT = "GCLIENT";
const token = () => ({ symbol: "USDC", decimals: 7 });

function invoice(id: string, overrides: Partial<Invoice> = {}): Invoice {
  return {
    id,
    freelancer: ME,
    client: CLIENT,
    token: "CTOKEN",
    amount: 25_5000000n,
    description: `Invoice ${id}`,
    dueDate: 0n,
    status: "Pending",
    createdAt: 1_767_225_600n, // 2026-01-01T00:00:00Z
    paidAt: 0n,
    ...overrides,
  };
}

describe("selection", () => {
  it("toggles one invoice on and off without mutating the input", () => {
    const empty = new Set<string>();
    const one = toggleSelected(empty, "1");
    expect([...one]).toEqual(["1"]);
    expect(empty.size).toBe(0);
    expect(toggleSelected(one, "1").size).toBe(0);
  });

  it("reports none / some / all for the visible list", () => {
    expect(selectAllState([], new Set(["1"]))).toBe("none");
    expect(selectAllState(["1", "2"], new Set())).toBe("none");
    expect(selectAllState(["1", "2"], new Set(["1"]))).toBe("some");
    expect(selectAllState(["1", "2"], new Set(["1", "2", "9"]))).toBe("all");
  });

  it("select-all selects only what the filters show", () => {
    // "3" is filtered out, so it is not selected.
    const next = toggleSelectAll(["1", "2"], new Set());
    expect([...next].sort()).toEqual(["1", "2"]);
  });

  it("select-all clears the visible rows but keeps hidden selections", () => {
    const next = toggleSelectAll(["1", "2"], new Set(["1", "2", "3"]));
    expect([...next]).toEqual(["3"]);
  });

  it("acts only on selected invoices that are still visible, in list order", () => {
    const visible = [invoice("3"), invoice("1")];
    const result = selectedVisible(visible, new Set(["1", "2", "3"]));
    expect(result.map((i) => i.id)).toEqual(["3", "1"]);
  });
});

describe("buildReminderMessages", () => {
  it("includes unpaid invoices you issued and counts the rest as skipped", () => {
    const { text, included, skipped } = buildReminderMessages(
      [
        invoice("1"),
        invoice("2", { status: "Paid" }),
        invoice("3", { freelancer: CLIENT, client: ME }),
        invoice("4"),
      ],
      ME,
      token,
      "https://payloop.test",
    );

    expect(included).toBe(2);
    expect(skipped).toBe(2);
    expect(text).toContain("invoice #1 for 25.5 USDC");
    expect(text).toContain("https://payloop.test/pay/4");
    expect(text).not.toContain("#2");
    expect(text.split("\n\n")).toHaveLength(2);
  });
});

describe("buildSelectedCsv", () => {
  it("writes one row per selected invoice with the user's role", () => {
    const rows = parseCsv(
      buildSelectedCsv(
        [invoice("1"), invoice("2", { freelancer: CLIENT, client: ME })],
        ME,
        token,
      ),
    );
    expect(rows[0]).toEqual([...SELECTED_CSV_HEADER]);
    expect(rows[1].slice(0, 6)).toEqual([
      "1",
      "Pending",
      "freelancer",
      CLIENT,
      "25.5",
      "USDC",
    ]);
    expect(rows[1][8]).toBe("2026-01-01T00:00:00.000Z");
    expect(rows[2][2]).toBe("client");
  });

  it("neutralises spreadsheet formulas in descriptions", () => {
    const rows = parseCsv(
      buildSelectedCsv(
        [invoice("1", { description: '=HYPERLINK("http://evil","x")' })],
        ME,
        token,
      ),
    );
    expect(rows[1][7]).toBe('\'=HYPERLINK("http://evil","x")');
  });
});
