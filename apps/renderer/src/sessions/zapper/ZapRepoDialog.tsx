import type {
  RepoId,
  ZapperAction,
  ZapperRepoOverview,
} from "@mp-lb/simplkode-app"
import { useState } from "react"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ZapRepoServices } from "./ZapRepoServices"
import { ZapTaskForm } from "./ZapTaskForm"

/** Modal with full Services and Tasks controls for one repo's Zapper stack. */
export function ZapRepoDialog({
  overview,
  busy,
  isTaskRunning,
  onClose,
  onRunCommand,
}: {
  overview: ZapperRepoOverview | null
  busy: boolean
  isTaskRunning: (repoId: RepoId, taskName: string) => boolean
  onClose: () => void
  onRunCommand: (input: {
    repoId: RepoId
    action: ZapperAction
    target?: string | undefined
    params?: Record<string, string> | undefined
  }) => Promise<{ ok: true } | { ok: false; message: string }>
}) {
  const [error, setError] = useState("")
  const [message, setMessage] = useState("")

  const run = async (
    action: ZapperAction,
    target?: string,
    params?: Record<string, string>
  ) => {
    if (!overview) return
    setError("")
    setMessage("")

    const result = await onRunCommand({
      repoId: overview.repoId,
      action,
      target,
      params,
    })

    if (result.ok) {
      setMessage(
        action === "task"
          ? `Task ${target} completed.`
          : "Service action completed."
      )
    } else {
      setError(result.message)
    }
  }

  return (
    <Dialog
      open={overview !== null}
      onOpenChange={(open) => {
        if (!open) {
          setError("")
          setMessage("")
          onClose()
        }
      }}
    >
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>
            {overview ? `Zapper · ${overview.slug}` : "Zapper"}
          </DialogTitle>
          {overview?.worktree ? (
            <DialogDescription>
              Running in this chat's worktree
            </DialogDescription>
          ) : null}
        </DialogHeader>
        {error ? (
          <p role="alert" className="text-xs text-destructive">
            {error}
          </p>
        ) : null}
        {message ? (
          <p role="status" className="text-xs text-muted-foreground">
            {message}
          </p>
        ) : null}
        {overview ? (
          overview.error ? (
            <p className="text-xs text-destructive">{overview.error}</p>
          ) : (
            <Tabs defaultValue="services">
              <TabsList className="mb-3">
                <TabsTrigger value="services">Services</TabsTrigger>
                <TabsTrigger value="tasks">Tasks</TabsTrigger>
              </TabsList>
              <TabsContent value="services">
                <ZapRepoServices
                  overview={overview}
                  busy={busy}
                  onAction={(action, target) => run(action, target)}
                />
              </TabsContent>
              <TabsContent value="tasks" className="flex flex-col gap-3">
                {overview.tasks.length === 0 ? (
                  <p className="text-muted-foreground">No tasks configured</p>
                ) : (
                  overview.tasks.map((task) => (
                    <ZapTaskForm
                      key={task.name}
                      task={task}
                      busy={busy || isTaskRunning(overview.repoId, task.name)}
                      onRun={(params) => run("task", task.name, params)}
                    />
                  ))
                )}
              </TabsContent>
            </Tabs>
          )
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
