import type { Repo } from "@mp-lb/simplcode-app"
import { useState } from "react"
import { formValuesFromInspection } from "./formValuesFromInspection"
import { type AddedFolder, RepoForm } from "./RepoForm"
import { RepoPathStep } from "./RepoPathStep"

/**
 * Adds a repo in two steps: its folder first, then the rest of its
 * settings, filled in from what's in the folder (its
 * `.simplcode/config.yaml`, else its checkout), so a repo whose file covers
 * everything only needs confirming.
 */
export function AddRepo({
  repos,
  onDone,
}: {
  repos: ReadonlyArray<Repo>
  onDone: () => void
}) {
  const [folder, setFolder] = useState<AddedFolder | null>(null)
  const [changing, setChanging] = useState(false)

  if (!folder || changing)
    return (
      <RepoPathStep
        initialPath={folder?.values.localPath ?? null}
        onCancel={onDone}
        onInspected={(localPath, inspected) => {
          setFolder({
            values: formValuesFromInspection(localPath, inspected),
            config: inspected.config,
            problem: inspected.problem,
          })

          setChanging(false)
        }}
      />
    )

  return (
    <RepoForm
      key={folder.values.localPath}
      repo={null}
      added={folder}
      repos={repos}
      onChangePath={() => setChanging(true)}
      onDone={onDone}
    />
  )
}
