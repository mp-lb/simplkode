import { SmilePlus } from "lucide-react"
import type { ReactNode } from "react"
import { EmojiPicker } from "@/components/ui/emoji-picker"
import { FieldLabel } from "./FieldLabel"

/**
 * The repo form's emoji: a picker beside the slug, clearable. Empty, it
 * shows the emoji from `.simplcode/config.yaml` (`fileEmoji`) if there is
 * one, which the repo then uses.
 */
export function RepoEmojiField({
  value,
  fileEmoji,
  action,
  onChange,
}: {
  value: string
  fileEmoji: string
  action?: ReactNode
  onChange: (emoji: string) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel action={action}>Emoji</FieldLabel>
      <EmojiPicker
        aria-label={
          value === "" && fileEmoji !== ""
            ? `Choose emoji (using ${fileEmoji} from repo settings)`
            : "Choose emoji"
        }
        clearable
        placeholder={
          fileEmoji ? (
            // Dimmed, so an inherited emoji doesn't look like one set here.
            <span className="opacity-50">{fileEmoji}</span>
          ) : (
            <SmilePlus className="size-4" />
          )
        }
        value={value}
        onChange={onChange}
      />
    </div>
  )
}
