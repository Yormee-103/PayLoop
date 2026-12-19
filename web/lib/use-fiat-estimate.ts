"use client";

import { useEffect, useState } from "react";
import { getExchangeRate } from "./exchange-rates";
import {
  FIAT_ESTIMATE_CURRENCY,
  FIAT_PREFERENCE_EVENT,
  FIAT_PREFERENCE_STORAGE_KEY,
  readFiatPreference,
  writeFiatPreference,
} from "./fiat-preference";
import type { FiatRate } from "./format";

/** The fiat-estimate display setting, kept in sync across components and tabs. */
export function useFiatPreference(): [boolean, (enabled: boolean) => void] {
  const [enabled, setEnabled] = useState(false);
  useEffect(() => {
    const sync = () => setEnabled(readFiatPreference());
    const onStorage = (event: StorageEvent) => {
      if (event.key === FIAT_PREFERENCE_STORAGE_KEY) sync();
    };
    sync();
    window.addEventListener(FIAT_PREFERENCE_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(FIAT_PREFERENCE_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  return [enabled, writeFiatPreference];
}

/**
 * Rate for `symbol` in the estimate currency, or null while loading or when
 * no live or cached rate exists. The shared provider caches rates, so many
 * amounts on one page cost one lookup.
 */
export function useFiatRate(
  symbol: string | undefined,
  enabled: boolean,
): FiatRate | null {
  const [rate, setRate] = useState<FiatRate | null>(null);
  useEffect(() => {
    if (!enabled || !symbol) {
      setRate(null);
      return;
    }
    let active = true;
    getExchangeRate(symbol, FIAT_ESTIMATE_CURRENCY)
      .then((quote) => {
        if (!active) return;
        setRate({
          rate: quote.rate,
          quote: quote.quote,
          fetchedAt: quote.fetchedAt,
        });
      })
      .catch(() => {
        if (active) setRate(null);
      });
    return () => {
      active = false;
    };
  }, [symbol, enabled]);
  return rate;
}
