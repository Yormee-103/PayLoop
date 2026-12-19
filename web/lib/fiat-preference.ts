// Whether token amounts also show an approximate fiat value (#258). Off by
// default; stored locally and broadcast so every TokenAmount on the page
// updates when the setting changes.

import {
  getSafeLocalStorageItem,
  setSafeLocalStorageItem,
} from "./safe-storage";

export const FIAT_PREFERENCE_STORAGE_KEY = "payloop.fiat-estimate";
export const FIAT_PREFERENCE_EVENT = "payloop:fiat-estimate";
/** Fiat currency the estimate is shown in. */
export const FIAT_ESTIMATE_CURRENCY = "NGN";

export function readFiatPreference(): boolean {
  return getSafeLocalStorageItem(FIAT_PREFERENCE_STORAGE_KEY) === "on";
}

export function writeFiatPreference(enabled: boolean): void {
  setSafeLocalStorageItem(FIAT_PREFERENCE_STORAGE_KEY, enabled ? "on" : "off");
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(FIAT_PREFERENCE_EVENT));
  }
}
