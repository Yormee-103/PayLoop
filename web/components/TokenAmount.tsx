"use client";

import { formatAmount, formatFiatEstimate } from "@/lib/format";
import { useTokenMeta } from "@/lib/use-token-meta";
import { useFiatPreference, useFiatRate } from "@/lib/use-fiat-estimate";

// Renders an on-chain amount using the decimals and symbol of the token
// recorded on the invoice, not the deployment-wide defaults.
//
// #258: when the user turns on fiat estimates (Settings), an approximate naira
// value follows the amount, marked as an estimate with the rate's age. Nothing
// is added when no live or cached rate is available. `fiat` overrides the
// setting for one amount (e.g. `fiat={false}` inside a CSV preview).
export function TokenAmount({
  amount,
  tokenId,
  className,
  symbolClassName = "text-xs font-normal text-slate-400",
  fiat,
}: {
  amount: bigint;
  tokenId?: string;
  className?: string;
  symbolClassName?: string;
  fiat?: boolean;
}) {
  const meta = useTokenMeta(tokenId);
  const [preferred] = useFiatPreference();
  const showFiat = fiat ?? preferred;
  const rate = useFiatRate(meta.symbol, showFiat);
  const estimate = showFiat
    ? formatFiatEstimate(amount, meta.decimals, rate)
    : null;
  return (
    <span className={className}>
      {formatAmount(amount, meta.decimals)}{" "}
      <span className={symbolClassName}>{meta.symbol}</span>
      {estimate && (
        <span
          className="ml-1 text-xs font-normal text-slate-400"
          data-testid="fiat-estimate"
          title={`Estimate only. Exchange rate fetched ${estimate.age}.`}
        >
          ({estimate.text} · estimate, rate {estimate.age})
        </span>
      )}
    </span>
  );
}
