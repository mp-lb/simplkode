import type { RepoId } from "@mp-lb/simplcode-app"
import { GitBranch, Layers } from "lucide-react"
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import type { ChatRepo } from "./ChatRepo"

/**
 * Picks which of a chat's repos to work on, by keyboard: "All" first (so
 * Enter takes it), unless only one may be picked.
 */
export function GitRepoPicker({
  repos,
  allowAll,
  onPick,
}: {
  repos: ReadonlyArray<ChatRepo>
  allowAll: boolean
  onPick: (repoIds: ReadonlyArray<RepoId>) => void
}) {
  return (
    <Command className="border">
      <CommandInput autoFocus placeholder="Pick a repo" />
      <CommandList>
        <CommandEmpty>No repos found.</CommandEmpty>
        {allowAll ? (
          <CommandItem
            value="all"
            keywords={["all"]}
            onSelect={() => onPick(repos.map(({ repo }) => repo.id))}
          >
            <Layers className="text-muted-foreground" />
            All {repos.length} repos
          </CommandItem>
        ) : null}
        {repos.map(({ repo, worktree }) => (
          <CommandItem
            key={repo.id}
            value={repo.slug}
            onSelect={() => onPick([repo.id])}
          >
            <GitBranch className="text-muted-foreground" />
            {repo.slug}
            {worktree ? (
              <span className="text-muted-foreground">worktree</span>
            ) : null}
          </CommandItem>
        ))}
      </CommandList>
    </Command>
  )
}
