import { useState } from "react"
import { Button } from "@/components/ui/button"
import { useRepoActions } from "../repos/useRepoActions"
import { useRepos } from "../repos/useRepos"
import { SettingRow } from "../settings/SettingRow"

/**
 * Deletes every repo from simplkode (their folders stay on disk), after a
 * second click to confirm.
 */
export function DeleteAllReposAction() {
  const repos = useRepos()
  const actions = useRepoActions()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  const deleteAll = async () => {
    setBusy(true)
    setFailure(null)

    for (const repo of repos) {
      const result = await actions.remove(repo.id)
      if (!result.ok) setFailure(`${repo.slug}: ${result.message}`)
    }

    setBusy(false)
    setConfirming(false)
  }

  return (
    <SettingRow
      label="Delete all repos"
      description={
        failure ??
        `Forgets all ${repos.length} repos. Their folders stay on disk.`
      }
    >
      {confirming ? (
        <div className="flex gap-1">
          <Button
            size="sm"
            variant="ghost"
            disabled={busy}
            onClick={() => setConfirming(false)}
          >
            Cancel
          </Button>
          <Button
            size="sm"
            variant="destructive"
            disabled={busy}
            onClick={() => void deleteAll()}
          >
            Delete {repos.length}
          </Button>
        </div>
      ) : (
        <Button
          size="sm"
          variant="outline"
          disabled={repos.length === 0}
          onClick={() => setConfirming(true)}
        >
          Delete all
        </Button>
      )}
    </SettingRow>
  )
}
