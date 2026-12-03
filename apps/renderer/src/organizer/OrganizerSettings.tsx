import {
  type AppSettings,
  DEFAULT_ORGANIZER_INSTRUCTIONS,
  ORGANIZER_INSTRUCTIONS_MAX_LENGTH,
  organizerLabelStyles,
  organizerTagSchemes,
} from "@mp-lb/simplcode-app"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { useAppSettings } from "../appSettings/useAppSettings"
import { useSaveAppSettings } from "../appSettings/useSaveAppSettings"
import { joinInstructions } from "./joinInstructions"
import { PresetChips } from "./PresetChips"
import { splitInstructions } from "./splitInstructions"

/** How long typing pauses before the instructions save. */
const SAVE_AFTER_MS = 800

/**
 * The organizer's instructions: presets for how labels read and what tags
 * mean, each replacing its own paragraph, and the text itself to make your
 * own. Saves after a pause in typing, on leaving the field, and on a preset.
 */
export function OrganizerSettings() {
  const settings = useAppSettings()
  const save = useSaveAppSettings()
  const [draft, setDraft] = useState<string | null>(null)
  const stored = settings?.organizerInstructions ?? ""
  const text = draft ?? stored
  const { labels, tags } = splitInstructions(text)

  // What's typed shows until the server has it, so saving never flickers.
  if (draft !== null && draft === stored) setDraft(null)

  const persist = (next: string) => {
    if (settings && next !== stored)
      save({ ...settings, organizerInstructions: next } satisfies AppSettings)
  }

  const commit = (next: string) => {
    setDraft(next)
    persist(next)
  }

  useEffect(() => {
    if (draft === null) return
    const timer = setTimeout(() => persist(draft), SAVE_AFTER_MS)
    return () => clearTimeout(timer)
  })

  return (
    <div className="flex flex-col gap-3">
      <PresetChips
        label="Labels"
        presets={organizerLabelStyles}
        picked={organizerLabelStyles.find((s) => s.text === labels)?.id ?? null}
        disabled={!settings}
        onPick={(paragraph) => commit(joinInstructions(paragraph, tags))}
      />
      <PresetChips
        label="Tags"
        presets={organizerTagSchemes}
        picked={organizerTagSchemes.find((s) => s.text === tags)?.id ?? null}
        disabled={!settings}
        onPick={(paragraph) => commit(joinInstructions(labels, paragraph))}
      />
      <Textarea
        aria-label="Preparation instructions"
        className="min-h-40 font-mono"
        maxLength={ORGANIZER_INSTRUCTIONS_MAX_LENGTH}
        placeholder="Leave blank for plain labels, tagged only with tags you already use."
        disabled={!settings}
        value={text}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          if (draft !== null) persist(draft)
        }}
      />
      <div className="flex items-center justify-between gap-4">
        <p className="text-muted-foreground">
          Each new agent is named and tagged once it&apos;s clear what it&apos;s
          for, and then left alone. Names and tags you give it yourself win.
        </p>
        <Button
          size="sm"
          variant="ghost"
          disabled={!settings || text === DEFAULT_ORGANIZER_INSTRUCTIONS}
          onClick={() => commit(DEFAULT_ORGANIZER_INSTRUCTIONS)}
        >
          Reset
        </Button>
      </div>
    </div>
  )
}
