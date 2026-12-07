import type {
  RepoId,
  ZapperRepoOverview,
  ZapperTask,
} from "@mp-lb/simplcode-app"
import type { SessionId } from "@mp-lb/simplcode-sessions"
import { RefreshCw, Zap } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import { useSessionZapper } from "./useSessionZapper"
import { ZapRepoBar } from "./ZapRepoBar"
import { ZapRepoDialog } from "./ZapRepoDialog"
import { ZapRepoTile } from "./ZapRepoTile"
import { ZapTaskForm } from "./ZapTaskForm"
import { zapSummary } from "./zapSummary"

/**
 * Zapper controls in the session header when Zapper is enabled and at least
 * one of the chat's repos has a zap file. With one Zapper repo its bar sits
 * straight in the header, with a divider between it and the session actions;
 * with more, and always on a phone, a lightning-bolt button opens a dropdown
 * with a tile per repo.
 * Either can open the full Zapper modal.
 */
export function SessionZapper({ id }: { id: SessionId }) {
  const zapper = useSessionZapper(id)
  const [open, setOpen] = useState(false)
  const [modalRepoId, setModalRepoId] = useState<RepoId | null>(null)

  const [taskPrompt, setTaskPrompt] = useState<{
    repoId: RepoId
    slug: string
    task: ZapperTask
  } | null>(null)

  const [tileErrors, setTileErrors] = useState<Record<string, string>>({})
  const [taskError, setTaskError] = useState("")

  if (zapper.overviews.length === 0) return null

  const totalRunning = zapper.overviews.reduce(
    (sum, item) => sum + zapSummary(item).runningCount,
    0
  )

  const totalPending = zapper.overviews.reduce(
    (sum, item) => sum + zapSummary(item).pendingCount,
    0
  )

  const modalOverview: ZapperRepoOverview | null =
    modalRepoId === null
      ? null
      : (zapper.overviews.find((item) => item.repoId === modalRepoId) ?? null)

  const setTileError = (repoId: RepoId, message: string | null) => {
    setTileErrors((current) => {
      const next = { ...current }
      if (message === null) delete next[repoId]
      else next[repoId] = message
      return next
    })
  }

  const handleToggle = async (overview: ZapperRepoOverview) => {
    setTileError(overview.repoId, null)
    const active = zapSummary(overview).active

    const result = await zapper.runCommand({
      repoId: overview.repoId,
      action: active ? "down" : "up",
    })

    if (!result.ok) setTileError(overview.repoId, result.message)
  }

  const handleSelectTask = (overview: ZapperRepoOverview, task: ZapperTask) => {
    setTileError(overview.repoId, null)

    if (task.params && task.params.length > 0) {
      setOpen(false)
      setTaskError("")
      setTaskPrompt({ repoId: overview.repoId, slug: overview.slug, task })
      return
    }

    void zapper
      .runCommand({
        repoId: overview.repoId,
        action: "task",
        target: task.name,
      })
      .then((result) => {
        if (!result.ok) setTileError(overview.repoId, result.message)
      })
  }

  const handleOpenLink = async (overview: ZapperRepoOverview, url: string) => {
    setTileError(overview.repoId, null)
    const result = await zapper.openLink(overview.repoId, url)
    if (!result.ok) setTileError(overview.repoId, result.message)
  }

  const openModal = (repoId: RepoId) => {
    setOpen(false)
    setModalRepoId(repoId)
  }

  const [single] = zapper.overviews

  return (
    <>
      {/* One repo's bar in the header, where there's room for it (not a phone). */}
      {zapper.overviews.length === 1 && single ? (
        <div className="hidden sm:contents">
          <ZapRepoBar
            overview={single}
            boxed={false}
            busy={zapper.busyRepoIds.has(single.repoId)}
            error={tileErrors[single.repoId] ?? null}
            isTaskRunning={(taskName) =>
              zapper.isTaskRunning(single.repoId, taskName)
            }
            onToggle={() => void handleToggle(single)}
            onSelectTask={(task) => handleSelectTask(single, task)}
            onOpenLink={(link) => void handleOpenLink(single, link.url)}
            onMore={() => openModal(single.repoId)}
          />
          <Separator
            orientation="vertical"
            className="data-vertical:h-5 data-vertical:self-center"
          />
        </div>
      ) : null}
      {/* Otherwise, and always on a phone, a button opening a tile per repo. */}
      <div
        className={
          single && zapper.overviews.length === 1
            ? "contents sm:hidden"
            : "contents"
        }
      >
        <Popover
          open={open}
          onOpenChange={(next) => {
            setOpen(next)
            if (next) void zapper.refresh()
          }}
        >
          <Tooltip>
            <TooltipTrigger
              render={
                <PopoverTrigger
                  render={
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Zapper"
                      className="relative"
                    />
                  }
                />
              }
            >
              <Zap />
              {totalRunning > 0 || totalPending > 0 ? (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute top-1 right-1 size-1.5 rounded-full",
                    totalRunning > 0 ? "bg-emerald-500" : "bg-amber-500"
                  )}
                />
              ) : null}
            </TooltipTrigger>
            <TooltipContent side="bottom">
              {totalRunning > 0 ? `Zapper (${totalRunning} running)` : "Zapper"}
            </TooltipContent>
          </Tooltip>
          <PopoverContent align="end" className="w-80">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium">Zapper</span>
              <Button
                size="icon-xs"
                variant="ghost"
                aria-label="Refresh Zapper status"
                title="Refresh"
                disabled={zapper.refreshing}
                onClick={() => void zapper.refresh()}
              >
                <RefreshCw
                  className={cn(zapper.refreshing && "animate-spin")}
                />
              </Button>
            </div>
            <div className="flex flex-col gap-3">
              {zapper.overviews.map((overview) => (
                <ZapRepoTile
                  key={overview.repoId}
                  overview={overview}
                  busy={zapper.busyRepoIds.has(overview.repoId)}
                  error={tileErrors[overview.repoId] ?? null}
                  isTaskRunning={(taskName) =>
                    zapper.isTaskRunning(overview.repoId, taskName)
                  }
                  onToggle={() => void handleToggle(overview)}
                  onSelectTask={(task) => handleSelectTask(overview, task)}
                  onOpenLink={(link) => void handleOpenLink(overview, link.url)}
                  onMore={() => openModal(overview.repoId)}
                />
              ))}
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <ZapRepoDialog
        overview={modalOverview}
        busy={
          modalOverview !== null && zapper.busyRepoIds.has(modalOverview.repoId)
        }
        isTaskRunning={zapper.isTaskRunning}
        onClose={() => setModalRepoId(null)}
        onRunCommand={zapper.runCommand}
      />
      <Dialog
        open={taskPrompt !== null}
        onOpenChange={(next) => {
          if (!next) {
            setTaskPrompt(null)
            setTaskError("")
          }
        }}
      >
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>
              {taskPrompt
                ? `Run Zapper task · ${taskPrompt.slug}`
                : "Run Zapper task"}
            </DialogTitle>
          </DialogHeader>
          {taskError ? (
            <p role="alert" className="text-xs text-destructive">
              {taskError}
            </p>
          ) : null}
          {taskPrompt ? (
            <ZapTaskForm
              key={`${taskPrompt.repoId}-${taskPrompt.task.name}`}
              task={taskPrompt.task}
              busy={zapper.isTaskRunning(
                taskPrompt.repoId,
                taskPrompt.task.name
              )}
              onRun={async (params) => {
                setTaskError("")

                const result = await zapper.runCommand({
                  repoId: taskPrompt.repoId,
                  action: "task",
                  target: taskPrompt.task.name,
                  params,
                })

                if (result.ok) {
                  setTaskPrompt(null)
                } else {
                  setTaskError(result.message)
                }
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  )
}
