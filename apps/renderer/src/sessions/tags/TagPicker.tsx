import { tagPattern } from "@mp-lb/simplkode-app"
import { SectionedPicker } from "../draftSetup/SectionedPicker"
import type { PickerSections } from "../draftSetup/pickerSections"

const same = (tag: string) => tag

const emptyFor = (typed: string) =>
  typed === "" || tagPattern.test(typed)
    ? "No tags found."
    : "Use only letters, numbers, underscores and hyphens."

/**
 * An "Add tag" button opening a search of `sections` (the filtered tags,
 * recent ones, then the rest); picking one adds it, and a new one can be
 * typed in. `picked` are the tags already added.
 */
export function TagPicker({
  sections,
  picked,
  onPick,
}: {
  sections: PickerSections<string>
  picked: ReadonlyArray<string>
  onPick: (tag: string) => void
}) {
  const accepts = (typed: string) =>
    tagPattern.test(typed) &&
    !picked.some((tag) => tag.toLowerCase() === typed.toLowerCase())

  return (
    <SectionedPicker
      label="Add tag"
      placeholder="Find or add a tag"
      empty={emptyFor}
      sections={sections}
      keyOf={same}
      onPick={onPick}
      create={{ accepts, onCreate: onPick }}
    />
  )
}
