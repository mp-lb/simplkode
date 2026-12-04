import type { Repo } from "@mp-lb/simplcode-app"
import { SectionedPicker } from "../draftSetup/SectionedPicker"
import type { PickerSections } from "../draftSetup/pickerSections"

const slugOf = (repo: Repo) => repo.slug
const tagsOf = (repo: Repo) => repo.tags
const noneFound = () => "No repos found."

/**
 * An "Add repo" button opening a search of `sections` (the filtered repos,
 * recent ones, then the rest); picking one adds it.
 */
export function RepoPicker({
  sections,
  onPick,
}: {
  sections: PickerSections<Repo>
  onPick: (repo: Repo) => void
}) {
  return (
    <SectionedPicker
      label="Add repo"
      placeholder="Find a repo"
      empty={noneFound}
      sections={sections}
      keyOf={slugOf}
      keywordsOf={tagsOf}
      onPick={onPick}
    />
  )
}
