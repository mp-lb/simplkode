import type { Session } from "@mp-lb/simplcode-session"
import { Composer } from "./composer/Composer"
import { getSessionsBridge } from "./getSessionsBridge"
import { SessionTimeline } from "./timeline/SessionTimeline"

export function SessionView({ session }: { session: Session }) {
  const bridge = getSessionsBridge()

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="flex min-w-0 items-baseline gap-3 border-b px-6 py-3">
        <h1 className="min-w-0 shrink truncate text-sm font-medium">
          {session.title}
        </h1>
        <span
          className="min-w-0 flex-1 truncate font-mono text-xs text-muted-foreground"
          title={session.cwd}
        >
          {session.cwd}
        </span>
      </header>
      <SessionTimeline session={session} />
      <div className="mx-auto w-full max-w-3xl px-6 pb-6">
        <Composer
          key={session.id}
          autoFocus
          placeholder="Send a message"
          onSubmit={(text) => bridge.send({ sessionId: session.id, text })}
          onStop={
            session.status === "running"
              ? () => void bridge.interrupt(session.id)
              : undefined
          }
        />
      </div>
    </div>
  )
}
