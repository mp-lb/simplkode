/** What the repo form holds while it's being edited. */
export type RepoFormValues = {
  readonly slug: string
  readonly localPath: string
  readonly remoteUrl: string
  readonly tags: ReadonlyArray<string>
  readonly setupCommand: string
}
