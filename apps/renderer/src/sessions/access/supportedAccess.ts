import type { Access, Provider, ProviderId } from "@mp-lb/simplcode-sessions"

const all: ReadonlyArray<Access> = ["ask", "edits", "auto", "full"]

/** The access levels a provider supports; all of them while it's unknown. */
export function supportedAccess(
  providers: ReadonlyArray<Provider> | null,
  providerId: ProviderId | null
): ReadonlyArray<Access> {
  return (
    providers?.find((provider) => provider.id === providerId)?.access ?? all
  )
}
