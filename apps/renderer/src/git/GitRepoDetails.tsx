import type { GitRepoResult, GitRepoStatus } from "@mp-lb/simplcode-app"
import { cn } from "@/lib/utils"
import { changeKind } from "./changeKind"
import { resultLabel } from "./resultLabel"

const SHOWN_CHANGES = 50

const splitPath = (path: string) => {
  const slash = path.lastIndexOf("/")
  return { dir: path.slice(0, slash + 1), name: path.slice(slash + 1) }
}

/**
 * A repo's details, under its row while open: where it is and what it
 * tracks, then (past a divider) its changed files and last few commits.
 */
export function GitRepoDetails({
  status,
  result,
}: {
  status: GitRepoStatus
  result: GitRepoResult | null
}) {
  const { changes } = status
  const last = result ? resultLabel(result.status) : null

  return (
    <div className="flex flex-col gap-2 pt-1.5 pr-2 pb-3 pl-8 font-mono text-xs">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-muted-foreground">
        <span className="break-all">{status.folder}</span>
        {status.branch === null ? (
          <span className="text-amber-600 dark:text-amber-400">
            detached HEAD
          </span>
        ) : (
          <span>
            <span className="text-sky-600 dark:text-sky-400">
              {status.branch}
            </span>
            {" → "}
            {status.upstream ? (
              <span className="text-violet-600 dark:text-violet-400">
                {status.upstream}
              </span>
            ) : (
              <span className="italic">no upstream</span>
            )}
          </span>
        )}
        {status.worktree ? <span>worktree</span> : null}
      </div>
      {result ? (
        <p
          className={cn(
            "whitespace-pre-wrap",
            last?.bad
              ? "text-destructive"
              : "text-emerald-600 dark:text-emerald-400"
          )}
        >
          {result.message}
        </p>
      ) : null}
      <div className="border-t" />
      {status.error ? (
        <p className="whitespace-pre-wrap text-destructive">{status.error}</p>
      ) : (
        <>
          {changes.length ? (
            <ul className="grid grid-cols-[auto_1fr] items-baseline gap-x-2.5">
              {changes.slice(0, SHOWN_CHANGES).map((change) => {
                const kind = changeKind(change.code)
                const { dir, name } = splitPath(change.path)

                return (
                  <li
                    key={change.path}
                    className="col-span-2 grid grid-cols-subgrid"
                  >
                    <span className={kind.tone} title={kind.word}>
                      {kind.letter}
                    </span>
                    <span className="break-all">
                      <span className="text-muted-foreground">{dir}</span>
                      <span className="text-foreground">{name}</span>
                    </span>
                  </li>
                )
              })}
              {changes.length > SHOWN_CHANGES ? (
                <li className="col-start-2 text-muted-foreground">
                  and {changes.length - SHOWN_CHANGES} more
                </li>
              ) : null}
            </ul>
          ) : (
            <p className="text-emerald-600 dark:text-emerald-400">
              ✓ working tree clean
            </p>
          )}
          {status.recentCommits.length ? (
            <ul className="grid grid-cols-[auto_1fr_auto] items-baseline gap-x-2.5">
              {status.recentCommits.map((commit) => (
                <li
                  key={commit.hash}
                  className="col-span-3 grid grid-cols-subgrid"
                >
                  <span className="text-amber-600 dark:text-amber-400">
                    {commit.hash}
                  </span>
                  <span className="truncate text-foreground">
                    {commit.subject}
                  </span>
                  <span className="text-muted-foreground">{commit.when}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      )}
    </div>
  )
}
