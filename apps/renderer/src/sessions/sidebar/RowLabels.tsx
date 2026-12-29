import { QuickChatChip } from "../kind/QuickChatChip"
import { SquircleDashed } from "lucide-react"
import type { RowRepo } from "./RowRepo"
import type { SessionLockClaim } from "../../locks/SessionLockClaim"
import type { FleetMember } from "../../fleet/FleetSource"
import { LabelRow, type LabelItem } from "../LabelRow"
import { RowComputer } from "./RowComputer"
import { RowLockLabel } from "./RowLockLabel"
import { RowRepoLabel } from "./RowRepoLabel"
import { RowTagLabel } from "./RowTagLabel"

export function RowLabels({
  quickChat,
  device,
  repos,
  tags,
  locks = [],
}: {
  quickChat?: boolean
  device?: { computer: FleetMember; now: number } | undefined
  repos: readonly RowRepo[]
  tags: readonly string[]
  locks?: readonly SessionLockClaim[]
}) {
  const items: LabelItem[] = []
  if (device)
    items.push({
      type: "device",
      id: device.computer.id,
      face: <RowComputer {...device} />,
    })
  if (quickChat)
    items.push({
      type: "kind",
      id: "quick_chat",
      face: <QuickChatChip sidebar />,
    })
  for (const repo of quickChat ? [] : repos)
    items.push({
      type: "repo",
      id: repo.slug,
      face: <RowRepoLabel repo={repo} />,
    })
  for (const tag of tags)
    items.push({ type: "tag", id: tag, face: <RowTagLabel tag={tag} /> })
  for (const claim of locks)
    items.push({
      type: "lock",
      id: claim.lock.name,
      face: <RowLockLabel claim={claim} />,
    })

  if (items.length) return <LabelRow variant="sidebar" items={items} />

  return (
    <span className="flex items-center gap-0.5 text-[13px] whitespace-nowrap text-muted-foreground/70">
      <SquircleDashed className="size-3.5!" />
      No repos
    </span>
  )
}
