import { Fragment } from "react"
import type { RowRepo } from "./RowRepo"
import type { SessionLockClaim } from "../../locks/SessionLockClaim"
import { RowLockLabel } from "./RowLockLabel"
import { RowRepoLabel } from "./RowRepoLabel"
import { RowTagLabel } from "./RowTagLabel"
import { useFitRowLabels } from "./useFitRowLabels"

/**
 * A sidebar row's repos, then its tags, then its locks, on one line beneath
 * its title. It's a preview: as many as fit show, and a plain `+N` counts
 * the rest, which the chat's header lists in full. Locks always show, so
 * repos and tags make room for them.
 */
export function RowLabels({
  repos,
  tags,
  locks = [],
}: {
  repos: readonly RowRepo[]
  tags: readonly string[]
  locks?: readonly SessionLockClaim[]
}) {
  const labels = [
    ...repos.map((repo) => ({
      key: `repo:${repo.slug}`,
      node: <RowRepoLabel repo={repo} />,
    })),
    ...tags.map((tag) => ({
      key: `tag:${tag}`,
      node: <RowTagLabel tag={tag} />,
    })),
    ...locks.map((claim) => ({
      key: `lock:${claim.lock.name}`,
      node: <RowLockLabel claim={claim} />,
    })),
  ]

  const { containerRef, measurementRef, shown } = useFitRowLabels(
    labels.length,
    locks.length
  )

  const hiddenCount = labels.length - shown.length
  const isRepoOrTag = (index: number) => index < labels.length - locks.length

  const render = (index: number) => (
    <Fragment key={labels[index]!.key}>{labels[index]!.node}</Fragment>
  )

  return (
    <span className="relative flex min-w-0 text-[13px] whitespace-nowrap text-muted-foreground">
      <span
        ref={containerRef}
        className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden"
      >
        {shown.filter(isRepoOrTag).map(render)}
        {/* The count of hidden repos and tags, before the locks that made room. */}
        {hiddenCount > 0 ? (
          <span
            aria-label={`${hiddenCount} more`}
            className="shrink-0 text-muted-foreground/70"
          >
            +{hiddenCount}
          </span>
        ) : null}
        {shown.filter((index) => !isRepoOrTag(index)).map(render)}
      </span>
      {/* Clipped invisible strip measuring every label and +N before paint. */}
      <span
        aria-hidden="true"
        className="pointer-events-none invisible absolute inset-0 overflow-hidden"
      >
        <span ref={measurementRef} className="flex w-max items-center gap-2">
          {labels.map((label) => (
            <Fragment key={label.key}>{label.node}</Fragment>
          ))}
          {labels.map((_, index) => (
            <span key={`more-${index + 1}`} className="shrink-0">
              +{index + 1}
            </span>
          ))}
        </span>
      </span>
    </span>
  )
}
