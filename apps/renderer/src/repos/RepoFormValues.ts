import type { RepoType } from "@mp-lb/simplcode-app"

/**
 * What the repo form holds while it's being edited. The remote is kept
 * while its type has none, so switching back brings it back.
 */
export type RepoFormValues = {
  readonly type: RepoType
  readonly slug: string
  readonly localPath: string
  readonly remote: string
  readonly emoji: string
  readonly description: string
  readonly tags: ReadonlyArray<string>
  readonly setupCommand: string
}
