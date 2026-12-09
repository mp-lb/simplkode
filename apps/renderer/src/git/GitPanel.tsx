import { Spinner } from "@/components/Spinner"
import { GitCommitMessage } from "./GitCommitMessage"
import { gitEntries } from "./gitEntries"
import { GitList } from "./GitList"
import { GitPublishPrompt } from "./GitPublishPrompt"
import type { GitScope } from "./GitScope"
import { scopeTarget } from "./scopeTarget"
import { useChatRepos } from "./useChatRepos"
import { useGitActions } from "./useGitActions"
import { useGitStatus } from "./useGitStatus"

/**
 * The git dialog's content: the scope's repos with their status, and what
 * to do with each (commit, sync, publish), all by keyboard.
 */
export function GitPanel({ scope }: { scope: GitScope }) {
  const chatRepos = useChatRepos(scope._tag === "chat" ? scope.sessionId : null)

  const target =
    scope._tag === "chat"
      ? scopeTarget(
          scope,
          chatRepos.map(({ repo }) => repo.id)
        )
      : scope._tag === "repo"
        ? scopeTarget(scope, [scope.repoId])
        : ({ _tag: "all" } as const)

  const { statuses, error, refresh } = useGitStatus(target)

  if (error && !statuses) return <p className="text-destructive">{error}</p>
  if (!statuses) return <Spinner label="Reading status" className="size-4" />
  if (statuses.length === 0)
    return <p className="text-muted-foreground">No repos.</p>

  return <GitPanelList scope={scope} statuses={statuses} refresh={refresh} />
}

function GitPanelList({
  scope,
  statuses,
  refresh,
}: {
  scope: GitScope
  statuses: Parameters<typeof useGitActions>[1]
  refresh: () => Promise<void>
}) {
  const actions = useGitActions(scope, statuses, refresh)

  const slugOf = (id: string) =>
    statuses.find((status) => status.repoId === id)?.slug ?? id

  return (
    <>
      <GitList
        entries={gitEntries(scope, statuses)}
        busy={actions.busy}
        results={actions.results}
        active={!actions.committing && !actions.unpublished}
        onRun={actions.run}
      />
      {actions.error ? (
        <p className="text-destructive">{actions.error}</p>
      ) : null}
      {actions.committing ? (
        <GitCommitMessage
          slugs={actions.committing.map(slugOf)}
          onSubmit={actions.commit}
          onCancel={actions.cancelCommit}
        />
      ) : null}
      {actions.unpublished ? (
        <GitPublishPrompt
          branches={actions.unpublished.map((id) => {
            const status = statuses.find((s) => s.repoId === id)
            return `${slugOf(id)}:${status?.branch ?? ""}`
          })}
          onPublish={actions.publish}
          onSkip={actions.skipPublish}
        />
      ) : null}
      <p className="text-muted-foreground">
        ↑↓ to move, Enter to commit or sync, → for details, Esc to close.
      </p>
    </>
  )
}
