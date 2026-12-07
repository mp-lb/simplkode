import type { FileMatch } from "@mp-lb/simplkode-app"
import { useEffect, useRef, useState } from "react"
import { callSessions } from "../../../server/callSessions"
import { useSessionsConnection } from "../../../server/useSessionsConnection"

const DEBOUNCE_MS = 80
const RESULT_LIMIT = 30

/**
 * Searches files and directories across `folders` while an `@` mention is open.
 * Empty queries fire immediately so typing `@` populates suggestions right away.
 */
export function useFileSearch(input: {
  readonly active: boolean
  readonly folders: ReadonlyArray<string>
  readonly query: string
}): { readonly matches: ReadonlyArray<FileMatch>; readonly loading: boolean } {
  const { active, folders, query } = input
  const connection = useSessionsConnection()
  const foldersKey = folders.join("\0")

  const [state, setState] = useState<{
    readonly key: string
    readonly matches: ReadonlyArray<FileMatch>
  }>({ key: "", matches: [] })

  const requestIdRef = useRef(0)

  const shouldSearch = active && connection !== null && folders.length > 0
  const searchKey = shouldSearch ? `${foldersKey}\0${query}` : ""

  useEffect(() => {
    if (!shouldSearch || !connection) return

    const requestId = ++requestIdRef.current

    const run = () => {
      void callSessions(
        connection.app.searchFiles({
          folders: [...folders],
          query,
          limit: RESULT_LIMIT,
        })
      ).then((result) => {
        if (requestIdRef.current !== requestId) return

        setState((current) => ({
          key: searchKey,
          matches: result.ok ? result.value : current.matches,
        }))
      })
    }

    if (query === "") {
      run()
      return
    }

    const timer = window.setTimeout(run, DEBOUNCE_MS)

    return () => window.clearTimeout(timer)
    // foldersKey tracks folders without re-running on new array identities.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shouldSearch, connection, foldersKey, query, searchKey])

  if (!shouldSearch) {
    return { matches: [], loading: false }
  }

  return {
    matches: state.matches,
    loading: state.key !== searchKey,
  }
}
