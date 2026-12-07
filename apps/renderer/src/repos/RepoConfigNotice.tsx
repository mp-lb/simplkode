import {
  REPO_CONFIG_RELATIVE_PATH,
  type RepoConfigStatus,
} from "@mp-lb/simplcode-app"

/**
 * Quiet note in the repo form saying whether `<repo>/.simplcode/config.yaml`
 * is active (and overridden by values set in the app) or couldn't be read.
 */
export function RepoConfigNotice({
  status,
}: {
  status: RepoConfigStatus | null
}) {
  if (!status || status._tag === "missing") return null

  if (status._tag === "invalid") {
    return (
      <p role="alert" className="text-destructive">
        Couldn&apos;t read <code>{REPO_CONFIG_RELATIVE_PATH}</code>:{" "}
        {status.message}
      </p>
    )
  }

  return (
    <p className="text-muted-foreground">
      Settings come from <code>{REPO_CONFIG_RELATIVE_PATH}</code> unless set
      here. Each field says which; reset an override to use the file again.
    </p>
  )
}
