import {
  SESSION_TITLE_MAX_LENGTH,
  type SessionId,
} from "@mp-lb/simplkode-sessions"
import { useAtom } from "jotai"
import { Check, X } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { renameAtom } from "./renameAtom"

// The same type in both, so renaming shifts nothing.
const titleText = "text-base font-medium leading-6"

/**
 * A session's title in its header. Renaming it (clicking it, mod+r, or the
 * sidebar's menus, all through renameAtom) turns
 * it into a field as wide as its text, with confirm and cancel buttons:
 * Enter confirms, Escape cancels.
 */
export function SessionHeading({
  id,
  title,
  renamable,
}: {
  id: SessionId
  title: string
  /** Subagents keep the title their parent gave them. */
  renamable: boolean
}) {
  const [renaming, setRenaming] = useAtom(renameAtom)

  if (!renamable)
    return <h1 className={`min-w-0 truncate ${titleText}`}>{title}</h1>

  if (renaming !== id)
    return (
      <h1 className="flex min-w-0">
        <button
          type="button"
          title="Rename"
          // A hover background a little wider than the text, taking no room.
          className={`-mx-1 truncate rounded-sm px-1 text-left hover:bg-accent ${titleText}`}
          onClick={() => setRenaming(id)}
        >
          {title}
        </button>
      </h1>
    )

  return (
    <RenameForm
      key={id}
      id={id}
      initial={title}
      onDone={() => setRenaming(null)}
    />
  )
}

function RenameForm({
  id,
  initial,
  onDone,
}: {
  id: SessionId
  initial: string
  onDone: () => void
}) {
  const connection = useSessionsConnection()
  const [text, setText] = useState(initial)
  const next = text.trim()

  const save = () => {
    if (next !== "" && next !== initial && connection)
      void callSessions(connection.client.update({ id, title: next }))
    onDone()
  }

  return (
    <form
      className="flex min-w-0 items-center gap-1"
      onSubmit={(event) => {
        event.preventDefault()
        save()
      }}
    >
      <input
        autoFocus
        aria-label="Chat title"
        value={text}
        maxLength={SESSION_TITLE_MAX_LENGTH}
        // As wide as the text, up to a limit; an underline that takes no room.
        className={`field-sizing-content h-6 max-w-sm min-w-8 border-0 bg-transparent p-0 shadow-[0_1px_0] shadow-primary outline-none ${titleText}`}
        onFocus={(event) => event.currentTarget.select()}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault()
            event.stopPropagation()
            onDone()
          }
        }}
      />
      <Button
        type="submit"
        size="icon-sm"
        aria-label="Rename"
        disabled={next === ""}
        className="bg-green-600 text-white hover:bg-green-600/85"
      >
        <Check />
      </Button>
      <Button
        type="button"
        size="icon-sm"
        variant="secondary"
        aria-label="Cancel renaming"
        onClick={onDone}
      >
        <X />
      </Button>
    </form>
  )
}
