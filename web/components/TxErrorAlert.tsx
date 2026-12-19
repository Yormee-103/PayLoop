import { Alert, Spinner, TxLink } from "@/components/ui";
import type { ErrorView } from "@/lib/errors";
import { shortAddress } from "@/lib/format";

// Shows a plain-language error. When a transaction was already submitted it
// links to the explorer, and an unconfirmed transaction is shown as a notice
// rather than a failure because it may still go through.
//
// #259: for an unconfirmed transaction the caller can pass `onRecheck`. The
// alert then shows the hash, a "Check again" action and why new submissions
// are paused until the outcome is known.
export function TxErrorAlert({
  view,
  onRecheck,
  checking = false,
  note = null,
}: {
  view: ErrorView;
  onRecheck?: () => void;
  checking?: boolean;
  note?: string | null;
}) {
  const recoverable = view.unconfirmed && Boolean(view.txHash) && onRecheck;
  return (
    <Alert kind={view.unconfirmed ? "info" : "error"}>
      <span>{view.message}</span>
      {recoverable && view.txHash && (
        <span className="mt-2 block text-sm">
          Transaction{" "}
          <code
            className="break-all font-mono text-xs"
            title={view.txHash}
            data-testid="pending-tx-hash"
          >
            {shortAddress(view.txHash, 8)}
          </code>
        </span>
      )}
      {view.txHash && (
        <span className="mt-1 block">
          <TxLink hash={view.txHash} label="Check on the explorer" />
        </span>
      )}
      {recoverable && (
        <span className="mt-3 block space-y-2">
          <button
            type="button"
            onClick={onRecheck}
            disabled={checking}
            className="btn-ghost text-sm"
          >
            {checking ? (
              <>
                <Spinner /> Checking…
              </>
            ) : (
              "Check again"
            )}
          </button>
          <span className="block text-xs text-slate-400" role="status">
            {note ??
              "New submissions are paused until this transaction is confirmed or has expired, so nothing is sent twice."}
          </span>
        </span>
      )}
    </Alert>
  );
}
