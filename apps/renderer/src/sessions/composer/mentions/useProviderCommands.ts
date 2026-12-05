import type { ProviderCommands, ProviderId } from "@mp-lb/simplcode-sessions"
import { useEffect, useState } from "react"
import { callSessions } from "../../../server/callSessions"
import { useSessionsConnection } from "../../../server/useSessionsConnection"
import { useProviders } from "../../data/useProviders"

const EMPTY: ProviderCommands = { skills: [], slashCommands: [] }

/**
 * Skills and slash commands for `providerId`, starting immediately from the
 * machine-wide provider snapshot and enriching with any skills/commands
 * discovered inside `folders`.
 */
export function useProviderCommands(
  providerId: ProviderId | null,
  folders: ReadonlyArray<string>
): ProviderCommands & { readonly loading: boolean } {
  const connection = useSessionsConnection()
  const providers = useProviders()

  const baseProvider = providerId
    ? providers?.find((provider) => provider.id === providerId)
    : undefined

  const foldersKey = folders.join("\0")

  const [scoped, setScoped] = useState<{
    readonly key: string
    readonly commands: ProviderCommands | null
  } | null>(null)

  const shouldFetch =
    connection !== null && providerId !== null && folders.length > 0

  const cacheKey = shouldFetch ? `${providerId}\0${foldersKey}` : ""

  useEffect(() => {
    if (!shouldFetch || !connection || !providerId) return

    let cancelled = false

    void callSessions(
      connection.client.commands({
        provider: providerId,
        folders: [...folders],
      })
    ).then((result) => {
      if (cancelled) return

      setScoped({
        key: cacheKey,
        commands: result.ok ? result.value : null,
      })
    })

    return () => {
      cancelled = true
    }
    // foldersKey captures the exact ordered folder list.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldFetch, connection, providerId, foldersKey, cacheKey])

  if (!providerId) return { ...EMPTY, loading: false }

  const settled = scoped?.key === cacheKey

  if (shouldFetch && settled && scoped.commands) {
    return { ...scoped.commands, loading: false }
  }

  return {
    skills: baseProvider?.skills ?? EMPTY.skills,
    slashCommands: baseProvider?.slashCommands ?? EMPTY.slashCommands,
    loading: shouldFetch && !settled,
  }
}
