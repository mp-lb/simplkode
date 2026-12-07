import { PreviewChatHeader } from "./PreviewChatHeader"
import { PreviewComposer } from "./PreviewComposer"
import { PreviewUserMessage } from "./PreviewUserMessage"
import { PreviewWorkLine } from "./PreviewWorkLine"

export function PreviewChat() {
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <PreviewChatHeader />
      <div className="flex flex-1 flex-col gap-4 overflow-hidden px-4 py-6 text-[13px] leading-relaxed sm:px-6">
        <PreviewUserMessage>
          Move the session store off Mongo. Keep the Zod schemas as the source
          of truth.
        </PreviewUserMessage>
        <PreviewWorkLine>Worked for 38s › 4 files · +212 -87</PreviewWorkLine>
        <p className="max-w-[34rem]">
          Schemas now generate the Postgres tables. Sessions, tags and pins are
          migrated; the old collection stays read-only until you confirm.
        </p>
        <div className="mt-2 flex flex-col items-end gap-2.5">
          <span className="font-mono text-[10px] text-muted-foreground">
            ↳ Steer
          </span>
          <PreviewUserMessage>Add a rollback script too.</PreviewUserMessage>
        </div>
        <PreviewWorkLine>
          Continued for 12s › scripts/rollback.ts
        </PreviewWorkLine>
        <p className="max-w-[34rem]">
          Added a rollback script that restores the Mongo collection from the
          last snapshot. Run it with one command if anything looks off.
        </p>
      </div>
      <PreviewComposer />
    </div>
  )
}
