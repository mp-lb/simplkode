import { useEffect, useState } from "react"
import { callSessions } from "../../../server/callSessions"
import { useSessionsConnection } from "../../../server/useSessionsConnection"

type FileUrl =
  | { readonly state: "loading" }
  | { readonly state: "ready"; readonly url: string }
  | { readonly state: "missing"; readonly message: string }

/** A URL the page can load for an image or video on this machine, by path. */
export function useFileUrl(path: string): FileUrl {
  const connection = useSessionsConnection()

  const [result, setResult] = useState<{
    readonly path: string
    readonly value: FileUrl
  } | null>(null)

  useEffect(() => {
    if (!connection) return

    let current = true

    void callSessions(connection.client.fileUrl({ path })).then((issued) => {
      if (!current) return
      setResult({
        path,
        value: issued.ok
          ? {
              state: "ready",
              url: new URL(issued.value, connection.httpBaseUrl).toString(),
            }
          : { state: "missing", message: issued.message },
      })
    })

    return () => {
      current = false
    }
  }, [connection, path])

  return result?.path === path ? result.value : { state: "loading" }
}
