const legacyKey = /^simplcode(?=[:-])/

/**
 * Moves values stored under keys named before the rename to simplkode
 * (`simplcode:…`, `simplcode-…`) to their current keys, once. A value already
 * stored under the current key wins; the old key goes either way.
 */
export const adoptLegacyStorageKeys = (storage: Storage) => {
  const keys = Array.from({ length: storage.length }, (_, index) =>
    storage.key(index)
  ).filter((key): key is string => key !== null && legacyKey.test(key))

  for (const key of keys) {
    const current = key.replace(legacyKey, "simplkode")
    const value = storage.getItem(key)
    if (value !== null && storage.getItem(current) === null)
      storage.setItem(current, value)
    storage.removeItem(key)
  }
}
