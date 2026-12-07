// Imported first by each page's entry, before any atom reads its stored value,
// so settings stored before the rename to simplkode carry over.
import { adoptLegacyStorageKeys } from "./adoptLegacyStorageKeys"

try {
  adoptLegacyStorageKeys(localStorage)
  adoptLegacyStorageKeys(sessionStorage)
} catch {
  // Storage can be unavailable; the defaults apply then.
}
