import { useAtomValue } from "jotai"
import { useRepos } from "../../repos/useRepos"
import { DraftSection } from "../draftSetup/DraftSection"
import { pickerSections } from "../draftSetup/pickerSections"
import { useRecentTags } from "../recents/useRecentTags"
import { tagFilterAtom } from "../sidebar/tagFilterAtom"
import { addTag } from "./addTag"
import { TagChip } from "./TagChip"
import { TagPicker } from "./TagPicker"
import { useAllTags } from "./useAllTags"

const same = (tag: string) => tag

/**
 * The tags a new chat will start with: each as a chip (greyed while
 * they're the organizer's suggestion) and "Add tag", which offers the tags
 * the sidebar filters by, then recent ones, then the rest. Repos the
 * filter picks are offered with the repos instead (DraftRepos).
 */
export function DraftTags({
  tags,
  suggested,
  onChange,
}: {
  tags: ReadonlyArray<string>
  suggested: boolean
  onChange: (tags: ReadonlyArray<string>) => void
}) {
  const filtered = useAtomValue(tagFilterAtom).included
  const repoSlugs = new Set(useRepos().map((repo) => repo.slug))

  const sections = pickerSections(
    {
      current: filtered.filter((tag) => !repoSlugs.has(tag)),
      recent: useRecentTags(),
      all: useAllTags(),
    },
    tags,
    same
  )

  return (
    <DraftSection
      title="Tags"
      empty="No tags"
      isEmpty={tags.length === 0}
      actions={
        <TagPicker
          sections={sections}
          picked={tags}
          onPick={(tag) => onChange(addTag(tags, tag))}
        />
      }
    >
      {tags.map((tag) => (
        <TagChip
          key={tag}
          tag={tag}
          suggested={suggested}
          onRemove={() => onChange(tags.filter((other) => other !== tag))}
        />
      ))}
    </DraftSection>
  )
}
