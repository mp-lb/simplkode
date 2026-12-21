import type { RowRepo } from "./RowRepo"
import type { SessionLockClaim } from "../../locks/SessionLockClaim"
import type { FleetMember } from "../../fleet/FleetSource"
import { LabelRow, type LabelItem } from "../LabelRow"
import { RowComputer } from "./RowComputer"
import { RowLockLabel } from "./RowLockLabel"
import { RowRepoLabel } from "./RowRepoLabel"
import { RowTagLabel } from "./RowTagLabel"

export function RowLabels({
  device,
  repos,
  tags,
  locks = [],
}: {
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
  for (const repo of repos)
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
  return items.length ? <LabelRow variant="sidebar" items={items} /> : null
}
