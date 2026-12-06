import { Folder, Folders } from "lucide-react"
import { cn } from "@/lib/utils"
import { repoTone } from "./repoTone"

/**
 * A repo's icon, in its colour (repoTone): one folder for its checkout,
 * stacked folders for a worktree, a copy of it. `tinted={false}` leaves it
 * in the text's colour, for a filled background.
 */
export function RepoIcon({
  worktree,
  tinted = true,
  className,
}: {
  worktree: boolean
  tinted?: boolean
  className?: string | undefined
}) {
  const Icon = worktree ? Folders : Folder
  return <Icon className={cn(tinted && repoTone(worktree), className)} />
}
