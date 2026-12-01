import type { Repo } from "@mp-lb/simplcode-app"
import { FolderTree, GitBranchPlus } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/**
 * One repo as a card; clicking anywhere on it opens its editor, and its
 * buttons create a worktree or show its worktrees. Its tag area
 * always has room for three rows of tags (three 20px badges and two 4px
 * gaps), tags or not, and grows past that; the grid it sits in stretches
 * the other cards in its row to match.
 */
export function RepoCard({
  repo,
  onEdit,
  onNewWorktree,
  onShowWorktrees,
}: {
  repo: Repo
  onEdit: () => void
  onNewWorktree: () => void
  onShowWorktrees: () => void
}) {
  return (
    <Card
      size="sm"
      className="relative hover:bg-muted has-[[data-card-link]:focus-visible]:ring-2 has-[[data-card-link]:focus-visible]:ring-ring"
    >
      <CardHeader>
        <CardTitle className="truncate">
          <button
            type="button"
            data-card-link
            className="outline-none after:absolute after:inset-0"
            onClick={onEdit}
          >
            {repo.slug}
          </button>
        </CardTitle>
        <CardDescription className="truncate">{repo.localPath}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        <ul
          aria-label={`${repo.slug}'s tags`}
          className="flex min-h-17 flex-wrap content-start gap-1"
        >
          {repo.tags.map((tag) => (
            <li key={tag}>
              <Badge variant="secondary">{tag}</Badge>
            </li>
          ))}
        </ul>
      </CardContent>
      {/* Above the card's click-anywhere area, so they get their own clicks. */}
      <CardFooter className="relative z-10 gap-1">
        <Button size="xs" variant="outline" onClick={onNewWorktree}>
          <GitBranchPlus />
          New worktree
        </Button>
        <Button size="xs" variant="ghost" onClick={onShowWorktrees}>
          <FolderTree />
          Worktrees
        </Button>
      </CardFooter>
    </Card>
  )
}
