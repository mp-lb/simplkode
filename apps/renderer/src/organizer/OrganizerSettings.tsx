import {
  type AppSettings,
  DEFAULT_ORGANIZER_INSTRUCTIONS,
  ORGANIZER_INSTRUCTIONS_MAX_LENGTH,
} from "@mp-lb/simplkode-app"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useAppSettings } from "../appSettings/useAppSettings"
import { useSaveAppSettings } from "../appSettings/useSaveAppSettings"

/** How long typing pauses before the instructions save. */
const SAVE_AFTER_MS = 800

/**
 * Preparation's instructions, and Reset to go back to the default. Saves
 * after a pause in typing, on leaving the field, and on Reset.
 */
export function OrganizerSettings() {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const [draft, setDraft] = useState<string | null>(null)
  const stored = settings?.organizerInstructions ?? ""
  const text = draft ?? stored

  // What's typed shows until the server has it, so saving never flickers.
  if (draft !== null && draft === stored) setDraft(null)

  const persist = (next: string) => {
    if (settings && next !== stored)
      save({ ...settings, organizerInstructions: next } satisfies AppSettings)
  }

  useEffect(() => {
    if (draft === null) return
    const timer = setTimeout(() => persist(draft), SAVE_AFTER_MS)
    return () => clearTimeout(timer)
  })

  return (
    <div className="flex flex-col gap-3">
      <Textarea
        aria-label="Preparation instructions"
        className="min-h-40 font-mono"
        maxLength={ORGANIZER_INSTRUCTIONS_MAX_LENGTH}
        disabled={!settings}
        value={text}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== null) persist(draft)
        }}
      />
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          Signed in, they follow you to your other computers.
        </p>
        <Button
          size="sm"
          variant="ghost"
          disabled={!settings || text === DEFAULT_ORGANIZER_INSTRUCTIONS}
          onClick={() => {
            setDraft(DEFAULT_ORGANIZER_INSTRUCTIONS)
            persist(DEFAULT_ORGANIZER_INSTRUCTIONS)
          }}
        >
          Reset
        </Button>
      </div>
    </div>
  )
}
