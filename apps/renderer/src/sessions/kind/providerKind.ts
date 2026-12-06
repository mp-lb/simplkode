import type { Provider, ProviderId } from "@mp-lb/simplcode-sessions"

/** Whether a provider runs agents or quick chats; an agent while it's unknown. */
export function providerKind(
  providers: ReadonlyArray<Provider> | null,
  providerId: ProviderId | null
): Provider["kind"] {
  return (
    providers?.find((provider) => provider.id === providerId)?.kind ?? "agent"
  )
}
