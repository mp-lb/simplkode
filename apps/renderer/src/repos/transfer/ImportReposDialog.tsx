import type { DataExport, RepoImportPlan } from "@mp-lb/simplcode-app"
import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import type { CallResult } from "../../server/callSessions"
import { useRepoActions } from "../useRepoActions"
import { ImportPlanList } from "./ImportPlanList"

/**
 * Shows what importing `data` would change (a dry run, again whenever
 * deleting is switched on or off), then imports it on confirmation.
 * Repos the file lacks are only deleted when the user asks.
 */
export function ImportReposDialog({
  data,
  filename,
  onClose,
  onImported,
}: {
  data: DataExport
  filename: string
  onClose: () => void
  onImported: (plan: RepoImportPlan) => void
}) {
  const actions = useRepoActions()
  const [prune, setPrune] = useState(false)

  const [preview, setPreview] = useState<CallResult<RepoImportPlan> | null>(
    null
  )

  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    let current = true
    void actions.importAll(data, { prune, dryRun: true }).then((result) => {
      if (current) setPreview(result)
    })

    return () => {
      current = false
    }
  }, [actions, data, prune])

  const plan = preview?.ok ? preview.value : null

  const changes = plan
    ? plan.added.length + plan.updated.length + plan.removed.length
    : 0

  const apply = async () => {
    const result = await actions.importAll(data, { prune, dryRun: false })
    if (result.ok) onImported(result.value)
    else setFailure(result.message)
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose()
      }}
    >
      <DialogContent size="sm">
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            void apply()
          }}
        >
          <DialogHeader>
            <DialogTitle>Import repos</DialogTitle>
            <DialogDescription>
              Merges {data.repos.length} repos from {filename} by slug.
            </DialogDescription>
          </DialogHeader>
          {preview === null ? (
            <p className="text-muted-foreground">Checking…</p>
          ) : preview.ok ? (
            <ImportPlanList plan={preview.value} />
          ) : (
            <p role="alert" className="text-destructive">
              {preview.message}
            </p>
          )}
          <Label className="w-fit cursor-pointer">
            <Checkbox
              checked={prune}
              onCheckedChange={(next) => setPrune(next)}
            />
            Also delete repos the file doesn't list
          </Label>
          {failure ? (
            <p role="alert" className="text-destructive">
              {failure}
            </p>
          ) : null}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              autoFocus
              type="submit"
              variant={
                plan && plan.removed.length > 0 ? "destructive" : "default"
              }
              disabled={changes === 0}
            >
              Import
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
