import { QuickChatChip } from "./kind/QuickChatChip"
import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useSetAtom } from "jotai"
import { Badge } from "@/components/ui/badge"
import { cn } from "@/lib/utils"
import { useChatComputer } from "../fleet/useChatComputer"
import { claimTitle } from "../locks/claimTitle"
import { LockClaimIcon } from "../locks/LockClaimIcon"
import { lockTone } from "../locks/lockTone"
import { openLockAtom } from "../locks/openLockAtom"
import { sessionLockClaims } from "../locks/sessionLockClaims"
import { useLocks } from "../locks/useLocks"
import { useRepos } from "../repos/useRepos"
import { useSessionLabels } from "./data/useSessionLabels"
import { LabelRow, SessionLabelsButton, type LabelItem } from "./LabelRow"
import { RepoChip } from "./repos/RepoChip"
import { RepoPopover } from "./repos/RepoPopover"
import { RowComputer } from "./sidebar/RowComputer"
import { filterByTag } from "./sidebar/tagFilter"
import { tagFilterAtom } from "./sidebar/tagFilterAtom"
import { useNow } from "./sidebar/useNow"
import { TagChip } from "./tags/TagChip"
import { TagContextMenu } from "./tags/TagContextMenu"

/** The same actions are available inline, behind +N and in the phone popover. */
export function SessionLabels({
  id,
  quickChat,
  subagent,
}: {
  id: SessionId
  quickChat?: boolean
  subagent: boolean
}) {
  const computer = useChatComputer(id)
  const now = useNow((now) => now + 60_000)
  const labels = useSessionLabels().get(id)
  const repos = useRepos()
  const setTagFilter = useSetAtom(tagFilterAtom)
  const claims = sessionLockClaims(useLocks(), id)
  const openLock = useSetAtom(openLockAtom)
  const items: LabelItem[] = []

  if (computer)
    items.push({
      type: "device",
      id: computer.id,
      face: <RowComputer computer={computer} now={now} chip />,
    })

  if (quickChat)
    items.push({
      type: "kind",
      id: "quick_chat",
      face: <QuickChatChip />,
    })

  if (!subagent && labels) {
    for (const repo of quickChat ? [] : repos) {
      const link = labels.repos.find((one) => one.id === repo.id)
      if (!link) continue
      items.push({
        type: "repo",
        id: repo.id,
        face: (
          <RepoChip
            slug={repo.slug}
            emoji={repo.emoji}
            worktree={link.worktree !== null}
            title={`About ${repo.slug}`}
            className="hover:bg-secondary/70"
          />
        ),
        action: (face) => (
          <RepoPopover repo={repo} link={link}>
            {face}
          </RepoPopover>
        ),
      })
    }

    for (const tag of labels.tags) {
      items.push({
        type: "tag",
        id: tag,
        face: <TagChip tag={tag} className="hover:bg-secondary/70" />,
        action: (face) => (
          <TagContextMenu tag={tag}>
            <button
              type="button"
              title={`Filter by ${tag}`}
              className="flex cursor-pointer items-center"
              onClick={() =>
                setTagFilter((current) => ({
                  ...current,
                  ...filterByTag(current, tag),
                }))
              }
            >
              {face}
            </button>
          </TagContextMenu>
        ),
      })
    }
  }

  for (const claim of claims) {
    items.push({
      type: "lock",
      id: claim.lock.name,
      face: (
        <Badge className={cn(lockTone.chip, "hover:opacity-80")}>
          <LockClaimIcon claim={claim} />
          {claim.lock.name}
        </Badge>
      ),
      action: (face) => (
        <button
          type="button"
          title={claimTitle(claim)}
          className="flex cursor-pointer items-center"
          onClick={() => openLock(claim.lock.name)}
        >
          {face}
        </button>
      ),
    })
  }

  if (!items.length) return null
  return (
    <>
      <div className="hidden sm:contents">
        <LabelRow items={items} variant="header" />
      </div>
      <div className="contents sm:hidden">
        <SessionLabelsButton items={items} />
      </div>
    </>
  )
}
