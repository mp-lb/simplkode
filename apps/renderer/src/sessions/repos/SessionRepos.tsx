import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useRepos } from "../../repos/useRepos"
import { useSessionLabels } from "../data/useSessionLabels"
import { RepoChip } from "./RepoChip"
import { RepoPopover } from "./RepoPopover"

/**
 * The repos a session works on, as chips for beside its title, each
 * showing whether it is in a worktree. Clicking one shows its details
 * (RepoPopover). Repos deleted since are left out.
 */
export function SessionRepos({ id }: { id: SessionId }) {
  const links = useSessionLabels().get(id)?.repos ?? []
  const repos = useRepos()

  const shown = links.flatMap((link) => {
    const repo = repos.find((r) => r.id === link.id)
    return repo ? [{ link, repo }] : []
  })

  if (shown.length === 0) return null

  return (
    <ul
      aria-label="Repos"
      className="flex min-w-0 shrink items-center gap-1 overflow-hidden"
    >
      {shown.map(({ link, repo }) => (
        <li key={repo.id} className="flex">
          <RepoPopover repo={repo} link={link}>
            <RepoChip
              slug={repo.slug}
              worktree={link.worktree !== null}
              title={`About ${repo.slug}`}
              className="hover:bg-secondary/70"
            />
          </RepoPopover>
        </li>
      ))}
    </ul>
  )
}
