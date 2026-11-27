import {
  AuthOrchestrationOperateScope,
  type ThreadId,
} from "@mp-lb/simplcode-contracts"
import { useAtom } from "jotai"
import { Folder } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { usePrimaryEnvironmentId } from "~/state/environments"
import { useEnvironmentScope } from "~/state/session"
import { lastFolderAtom } from "./lastFolderAtom"
import { MessageComposer } from "./MessageComposer"
import { useStartSession } from "./useStartSession"

/** A draft: nothing exists until the first message starts the session. */
export function NewSessionView({
  onStarted,
}: {
  onStarted: (threadId: ThreadId) => void
}) {
  const environmentId = usePrimaryEnvironmentId()
  // Also keeps the session (and its grants) loaded for T3's command checks.
  const canOperate = useEnvironmentScope(
    environmentId,
    AuthOrchestrationOperateScope
  )
  const [folder, setFolder] = useAtom(lastFolderAtom)
  const [error, setError] = useState<string | null>(null)
  const startSession = useStartSession()

  const pickFolder = async () => {
    const picked = await window.desktopBridge?.pickFolder({
      initialPath: folder,
    })

    if (picked) setFolder(picked)
  }

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-lg font-medium">New session</h1>
      <Button
        variant="outline"
        className="min-w-0 justify-start"
        onClick={() => void pickFolder()}
      >
        <Folder />
        <span className="truncate">{folder ?? "Choose a folder"}</span>
      </Button>
      <MessageComposer
        placeholder={
          !environmentId
            ? "Connecting to the agent server…"
            : !canOperate
              ? "Signing in…"
              : "What should we work on?"
        }
        disabled={!environmentId || !canOperate || !folder}
        onSend={async (text) => {
          if (!environmentId || !folder) return false

          setError(null)

          try {
            onStarted(await startSession({ environmentId, folder, text }))

            return true
          } catch (cause) {
            setError(cause instanceof Error ? cause.message : String(cause))

            return false
          }
        }}
      />
      {error ? (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}
