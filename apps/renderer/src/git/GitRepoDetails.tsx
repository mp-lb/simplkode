import type { GitRepoResult, GitRepoStatus } from "@mp-lb/simplcode-app"
import { describeChange } from "./describeChange"

const SHOWN_CHANGES = 50

/** A repo's details, under its row while open: folder, upstream, last commit, changed files and last result. */
export function GitRepoDetails({
  status,
  result,
}: {
  status: GitRepoStatus
  result: GitRepoResult | null
}) {
  const { changes } = status

  return (
    <div className="flex flex-col gap-1 pb-2 pl-6 text-muted-foreground">
      <p className="font-mono break-all">{status.folder}</p>
      {result ? <p className="whitespace-pre-wrap">{result.message}</p> : null}
      {status.error ? (
        <p className="whitespace-pre-wrap text-destructive">{status.error}</p>
      ) : (
        <>
          <p>
            {status.branch === null
              ? "Not on a branch."
              : status.upstream
                ? `Tracks ${status.upstream}.`
                : "No upstream yet."}
            {status.worktree ? " A worktree of this chat." : ""}
          </p>
          {status.lastCommit ? (
            <p>
              Last commit{" "}
              <span className="font-mono">{status.lastCommit.hash}</span>{" "}
              <span className="text-foreground">
                {status.lastCommit.subject}
              </span>
              , {status.lastCommit.when}
            </p>
          ) : null}
          {changes.length ? (
            <ul className="flex flex-col">
              {changes.slice(0, SHOWN_CHANGES).map((change) => (
                <li key={change.path} className="flex gap-2">
                  <span className="w-20 shrink-0">
                    {describeChange(change.code)}
                  </span>
                  <span className="font-mono break-all text-foreground">
                    {change.path}
                  </span>
                </li>
              ))}
              {changes.length > SHOWN_CHANGES ? (
                <li>and {changes.length - SHOWN_CHANGES} more</li>
              ) : null}
            </ul>
          ) : null}
        </>
      )}
    </div>
  )
}
