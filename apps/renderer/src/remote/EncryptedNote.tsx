import { LockKeyhole } from "lucide-react"

/** Remote control's promise: only your devices can read what crosses the relay. */
export function EncryptedNote() {
  return (
    <div className="flex items-start gap-2 rounded-md border border-primary/30 bg-primary/5 p-2">
      <LockKeyhole className="mt-0.5 size-4 shrink-0 text-primary" />
      <div className="flex flex-col">
        <span className="font-medium">End-to-end encrypted</span>
        <span className="text-xs text-muted-foreground">
          Only this computer and your paired phones can read your chats. Not
          even the relay can.
        </span>
      </div>
    </div>
  )
}
