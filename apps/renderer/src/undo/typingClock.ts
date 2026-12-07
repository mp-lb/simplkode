let lastTypedAt = 0

/**
 * When the user last typed in any text field (ms), from `input` events,
 * which programmatic changes don't fire. `start` listens until its cleanup.
 */
export const typingClock = {
  start: () => {
    const onInput = () => {
      lastTypedAt = Date.now()
    }

    document.addEventListener("input", onInput, true)

    return () => document.removeEventListener("input", onInput, true)
  },
  lastTypedAt: () => lastTypedAt,
}
