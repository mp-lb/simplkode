import { SmilePlus } from "lucide-react"
import type { ReactNode } from "react"
import { EmojiPicker } from "@/components/ui/emoji-picker"
import { FieldLabel } from "./FieldLabel"
import type { RepoFieldMode } from "./repoFieldMode"

/**
 * The repo form's emoji: a picker beside the slug, clearable. While it
 * inherits from the repo's config file (`mode`), it's disabled and shows
 * the file's emoji.
 */
export function RepoEmojiField({
  value,
  fileEmoji,
  mode,
  action,
  onChange,
}: {
  value: string
  fileEmoji: string
  mode: RepoFieldMode
  action?: ReactNode
  onChange: (emoji: string) => void
}) {
  const disabled = mode === "inherited"

  return (
    <div className="flex flex-col gap-1.5">
      <FieldLabel mode={mode} action={action}>
        Emoji
      </FieldLabel>
      <EmojiPicker
        aria-label="Choose emoji"
        clearable
        disabled={disabled}
        placeholder={<SmilePlus className="size-4" />}
        value={disabled ? fileEmoji : value}
        onChange={onChange}
      />
    </div>
  )
}
