import type { NoticeEntry } from "@mp-lb/simplcode-sessions"
import { cn } from "@/lib/utils"

/** Something that happened to the session, such as an error. */
export function NoticeRow({ entry }: { entry: NoticeEntry }) {
  return (
    <p
      role={entry.tone === "error" ? "alert" : undefined}
      className={cn(
        "text-xs",
        entry.tone === "error" ? "text-destructive" : "text-muted-foreground"
      )}
    >
      {entry.text}
    </p>
  )
}
