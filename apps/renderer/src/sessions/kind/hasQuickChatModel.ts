import type { Provider } from "@mp-lb/simplkode-sessions"

/** A connected provider still needs to offer a model to start a quick chat. */
export function hasQuickChatModel(providers: ReadonlyArray<Provider> | null) {
  return (
    providers?.some(
      (provider) =>
        provider.kind === "quick_chat" &&
        provider.status === "ready" &&
        provider.models.length > 0
    ) ?? false
  )
}
