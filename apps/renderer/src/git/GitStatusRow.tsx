import type { GitRepoStatus } from "@mp-lb/simplcode-app"
import {
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion"
import { describeChange } from "./describeChange"

const SHOWN_CHANGES = 50

/** One repo's status: a summary line, opening to its upstream, last commit and changed files. */
export function GitStatusRow({ status }: { status: GitRepoStatus }) {
  const { changes } = status

  return (
    <AccordionItem value={status.repoId}>
      <AccordionTrigger className="gap-2">
        <span className="flex min-w-0 flex-1 items-baseline gap-2">
          <span className="truncate font-medium">{status.slug}</span>
          {status.branch ? (
            <span className="truncate font-mono text-muted-foreground">
              {status.branch}
            </span>
          ) : null}
        </span>
        <span className="flex shrink-0 gap-2 font-normal text-muted-foreground">
          {status.error ? (
            <span className="text-destructive">Couldn't read</span>
          ) : (
            <>
              {status.ahead ? <span>↑{status.ahead}</span> : null}
              {status.behind ? <span>↓{status.behind}</span> : null}
              <span className={changes.length ? "text-foreground" : undefined}>
                {changes.length
                  ? `${changes.length} change${changes.length === 1 ? "" : "s"}`
                  : "Clean"}
              </span>
            </>
          )}
        </span>
      </AccordionTrigger>
      <AccordionContent className="flex flex-col gap-1 text-muted-foreground [&_p:not(:last-child)]:mb-0">
        <p className="font-mono break-all">{status.folder}</p>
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
              <ul className="mt-1 flex flex-col">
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
      </AccordionContent>
    </AccordionItem>
  )
}
