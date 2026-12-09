import { repoTypeTraits, type Repo } from "@mp-lb/simplkode-app"
import { Folder, FolderTree, GitBranchPlus, Pin } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { getDesktop } from "../getDesktop"
import { TagChip } from "../sessions/tags/TagChip"
import { RemoteDetail } from "./RemoteDetail"
import { RepoContextMenu } from "./RepoContextMenu"
import { RepoDetail } from "./RepoDetail"

/**
 * One repo as a card; clicking anywhere on it opens its editor, and
 * right-clicking it clones it (when it isn't on this machine), opens git on
 * it, pins, writes the config file or deletes. A pinned repo
 * shows a pin by its slug. Its folder
 * and remote (if its type has one) open in the file manager and browser,
 * and, for a type with worktrees, its buttons create a worktree or show
 * its worktrees. Its tag area
 * always has room for three rows of tags (three 20px badges and two 4px
 * gaps), tags or not, and grows past that; the grid it sits in stretches
 * the other cards in its row to match.
 */
export function RepoCard({
  repo,
  onEdit,
  onNewWorktree,
  onShowWorktrees,
  onClone,
  onGit,
  onPin,
  onWriteConfig,
  onDelete,
}: {
  repo: Repo
  onEdit: () => void
  onNewWorktree: () => void
  onShowWorktrees: () => void
  onClone: (() => void) | null
  onGit: (() => void) | null
  onPin: (pinned: boolean) => void
  onWriteConfig: () => void
  onDelete: () => void
}) {
  const traits = repoTypeTraits[repo.type]

  return (
    <RepoContextMenu
      repo={repo}
      onClone={onClone}
      onGit={onGit}
      onPin={onPin}
      onWriteConfig={onWriteConfig}
      onDelete={onDelete}
    >
      <Card
        size="sm"
        className="relative hover:bg-muted has-[[data-card-link]:focus-visible]:ring-2 has-[[data-card-link]:focus-visible]:ring-ring"
      >
        <CardHeader>
          <CardTitle className="flex items-center gap-1.5">
            {repo.pinned ? (
              <Pin
                aria-label="Pinned"
                className="size-3.5 shrink-0 text-muted-foreground"
              />
            ) : null}
            <button
              type="button"
              data-card-link
              className="truncate outline-none after:absolute after:inset-0"
              onClick={onEdit}
            >
              {repo.emoji ? <span className="mr-1.5">{repo.emoji}</span> : null}
              {repo.slug}
            </button>
          </CardTitle>
          <ul aria-label={`About ${repo.slug}`} className="flex flex-col gap-1">
            <RepoDetail
              icon={Folder}
              text={repo.localPath}
              title="Open folder"
              copyText={repo.localPath}
              copyLabel="Copy path"
              onOpen={() => void getDesktop()?.folders.open(repo.localPath)}
            />
            <RemoteDetail repo={repo} />
          </ul>
        </CardHeader>
        <CardContent className="flex-1">
          <ul
            aria-label={`${repo.slug}'s tags`}
            className="flex min-h-17 flex-wrap content-start gap-1"
          >
            {repo.tags.map((tag) => (
              <li key={tag}>
                <TagChip tag={tag} />
              </li>
            ))}
          </ul>
        </CardContent>
        {/* Above the card's click-anywhere area, so they get their own clicks. */}
        {traits.worktrees ? (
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
        ) : null}
      </Card>
    </RepoContextMenu>
  )
}
