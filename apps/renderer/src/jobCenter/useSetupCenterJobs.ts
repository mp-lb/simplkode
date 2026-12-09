import { useAtomValue } from "jotai"
import { openChatAtom } from "../palette/openChatAtom"
import type { SetupJob } from "../sessions/kickoff/SetupJob"
import { useKickoffs } from "../sessions/kickoff/useKickoffs"
import type { CenterJob } from "./CenterJob"

const runningStep = (job: SetupJob) =>
  job.steps.find((step) => step.status === "running")?.label ?? "Starting"

/**
 * New chats' setups (worktrees and setup commands), as the job center
 * shows them: running and failed ones from the drafts, and the ones that
 * started their chat from the history.
 */
export function useSetupCenterJobs(): {
  readonly jobs: ReadonlyArray<CenterJob>
  readonly clearEnded: () => void
} {
  const kickoffs = useKickoffs()
  const open = useAtomValue(openChatAtom)

  const current = [...kickoffs.jobs].flatMap(
    ([draftId, job]): Array<CenterJob> =>
      job.phase === "started"
        ? []
        : [
            {
              key: `setup:${draftId}`,
              title: job.input.label,
              detail:
                job.phase === "failed" ? "Setup failed" : runningStep(job),
              state: job.phase,
              startedAt: job.startedAt,
              finishedAt: null,
              progress: null,
              open: open ? () => open.openDraft(draftId) : null,
              actions:
                job.phase === "running"
                  ? [{ label: "Cancel", run: () => kickoffs.cancel(draftId) }]
                  : [],
            },
          ]
  )

  const finished = kickoffs.finished.map(
    (setup): CenterJob => ({
      key: `setup:${setup.draftId}:${setup.finishedAt}`,
      title: setup.label,
      detail: "Set up",
      state: "done",
      startedAt: setup.startedAt,
      finishedAt: setup.finishedAt,
      progress: null,
      open: open ? () => open.openChat(setup.session) : null,
      actions: [],
    })
  )

  return { jobs: [...current, ...finished], clearEnded: kickoffs.clearFinished }
}
