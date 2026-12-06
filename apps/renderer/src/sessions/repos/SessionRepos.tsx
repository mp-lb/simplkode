import type { SessionId } from "@mp-lb/simplcode-sessions"
import { useRepos } from "../../repos/useRepos"
import { useSessionLabels } from "../data/useSessionLabels"
import { RepoChip } from "./RepoChip"
import { RepoPopover } from "./RepoPopover"

/**
 * The repos a session works on, in order, as chip list items for SessionLabels, each
 * showing whether it is in a worktree. Clicking one shows its details
 * (RepoPopover). Repos deleted since are left out.
 */
export function SessionRepos({ id }: { id: SessionId }) {
  const links = useSessionLabels().get(id)?.repos ?? []
  const repos = useRepos()

  // useRepos is in order, so going through it keeps the chips in order.
  const shown = repos.flatMap((repo) => {
    const link = links.find((l) => l.id === repo.id)
    return link ? [{ link, repo }] : []
  })

  return shown.map(({ link, repo }) => (
    <li key={repo.id} className="flex">
      <RepoPopover repo={repo} link={link}>
        <RepoChip
          slug={repo.slug}
          emoji={repo.emoji}
          worktree={link.worktree !== null}
          title={`About ${repo.slug}`}
          className="hover:bg-secondary/70"
        />
      </RepoPopover>
    </li>
  ))
}
