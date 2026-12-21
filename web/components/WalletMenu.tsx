"use client";

import { useEffect, useId, useRef, useState } from "react";
import { TxLink } from "./ui";
import { shortAddress, formatRateAge } from "@/lib/format";
import {
  describeRecentTransaction,
  type RecentTransaction,
} from "@/lib/recent-transactions";

// Wallet menu (#260): the connected address opens a small panel with the last
// transactions signed from this wallet, each linked to the explorer, plus
// Clear and Disconnect. Closes on Escape or a click outside.
export function WalletMenu({
  address,
  wrongNetwork,
  transactions,
  onClear,
  onDisconnect,
  disconnectLabel = "Disconnect",
}: {
  address: string;
  wrongNetwork: boolean;
  transactions: RecentTransaction[];
  onClear: () => void;
  onDisconnect: () => void;
  disconnectLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onPointer);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        aria-haspopup="true"
        title="Wallet menu"
        className="btn-ghost font-mono text-xs"
      >
        <span
          className={`h-2 w-2 rounded-full ${
            wrongNetwork ? "bg-amber-400" : "bg-emerald-400"
          }`}
        />
        {shortAddress(address)}
      </button>
      {open && (
        <div
          id={panelId}
          className="card absolute right-0 z-40 mt-2 w-80 space-y-3 p-4 text-sm"
        >
          <p className="break-all font-mono text-xs text-slate-400">
            {address}
          </p>
          <section aria-labelledby={`${panelId}-recent`}>
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 id={`${panelId}-recent`} className="font-semibold">
                Recent transactions
              </h2>
              {transactions.length > 0 && (
                <button
                  type="button"
                  onClick={onClear}
                  className="text-xs text-slate-400 underline hover:text-white"
                >
                  Clear
                </button>
              )}
            </div>
            {transactions.length === 0 ? (
              <p className="text-xs text-slate-400">
                Transactions you sign here will appear in this list.
              </p>
            ) : (
              <ul className="max-h-64 space-y-2 overflow-y-auto">
                {transactions.map((tx) => (
                  <li
                    key={tx.hash}
                    className="flex items-center justify-between gap-2"
                  >
                    <span>
                      <span className="block">
                        {describeRecentTransaction(tx)}
                      </span>
                      <span className="block text-xs text-slate-500">
                        {formatRateAge(tx.at) ?? ""}
                      </span>
                    </span>
                    <TxLink hash={tx.hash} label="Explorer" />
                  </li>
                ))}
              </ul>
            )}
          </section>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onDisconnect();
            }}
            className="btn-ghost w-full text-sm"
          >
            {disconnectLabel}
          </button>
        </div>
      )}
    </div>
  );
}
