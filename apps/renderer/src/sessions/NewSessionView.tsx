import type { CreateSessionInput, Session } from "@mp-lb/simplcode-session"
import { useState } from "react"
import { Composer } from "./composer/Composer"
import { FolderPicker } from "./FolderPicker"
import { rememberedFolder } from "./rememberedFolder"
import { useSessionDefaults } from "./useSessionDefaults"

type NewSessionViewProps = {
  onCreate: (input: CreateSessionInput) => Promise<Session>
}

/**
 * Drafting a session. Nothing exists until the first message is sent; sending
 * creates the session and delivers the message to it.
 */
export function NewSessionView({ onCreate }: NewSessionViewProps) {
  const defaults = useSessionDefaults()
  const [folder, setFolder] = useState(rememberedFolder.read)
  const [error, setError] = useState<string>()

  const cwd = folder ?? defaults?.cwd
  const provider = defaults?.providers[0]

  const chooseFolder = (next: string) => {
    setFolder(next)
    rememberedFolder.write(next)
  }

  const submit = async (text: string) => {
    if (!cwd || !provider) return
    setError(undefined)

    try {
      await onCreate({ providerId: provider.id, cwd, text })
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not start session."
      )

      throw cause
    }
  }

  return (
    <div className="flex h-full flex-col items-center justify-center px-6">
      <div className="flex w-full max-w-2xl flex-col gap-3">
        <h1 className="text-lg font-medium">New session</h1>
        <Composer
          autoFocus
          placeholder={`What should ${provider?.label ?? "the agent"} work on?`}
          onSubmit={submit}
        />
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          {cwd ? (
            <FolderPicker folder={cwd} onChange={chooseFolder} />
          ) : (
            <span />
          )}
          {provider ? <span>{provider.label}</span> : null}
        </div>
        {error ? (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  )
}
