"use client";

import { formatAmount } from "@/lib/format";
import { useTokenMeta } from "@/lib/use-token-meta";

/**
 * Builds the spoken label for an amount. Tickers are spelled letter by letter
 * so "USDC" is not read aloud as a word, and grouped numbers stay unambiguous
 * (issue #285). The visible markup is unchanged.
 */
export function buildAmountLabel(amount: string, symbol: string): string {
  const spoken = symbol
    .replace(/[^A-Za-z0-9]/g, "")
    .split("")
    .join(" ");
  return spoken ? `${amount} ${spoken}` : amount;
}

// Renders an on-chain amount using the decimals and symbol of the token
// recorded on the invoice, not the deployment-wide defaults.
export function TokenAmount({
  amount,
  tokenId,
  className,
  symbolClassName = "text-xs font-normal text-slate-400",
}: {
  amount: bigint;
  tokenId?: string;
  className?: string;
  symbolClassName?: string;
}) {
  const meta = useTokenMeta(tokenId);
  const formatted = formatAmount(amount, meta.decimals);
  return (
    <span className={className}>
      <span className="sr-only">{buildAmountLabel(formatted, meta.symbol)}</span>
      <span aria-hidden="true">
        {formatted}{" "}
        <span className={symbolClassName}>{meta.symbol}</span>
      </span>
    </span>
  );
}
