/** Something the user can do about a job from the job center. */
export type CenterJobAction = {
  readonly label: string
  readonly destructive?: boolean
  /** Does it; resolves to a message for the user when it fails. */
  readonly run: () => Promise<string | null> | void
}

/**
 * One job as the toolbar's job center shows it, whatever runs it: a server
 * job (worktree cleanup, deleting archived chats), an integration run or a
 * new chat's setup.
 * - `running`: under way;
 * - `failed`: it couldn't finish, and may need the user;
 * - `done`: it finished;
 * - `stopped`: the user stopped it.
 */
export type CenterJob = {
  readonly key: string
  readonly title: string
  /** One line on how it stands. */
  readonly detail: string
  readonly state: "running" | "failed" | "done" | "stopped"
  /** When it started and when it ended (null while it runs or unknown), as epoch ms. */
  readonly startedAt: number
  readonly finishedAt: number | null
  /** How far it has got, for a job that counts its steps. */
  readonly progress: { readonly done: number; readonly total: number } | null
  /** Shows the job where it belongs (its chat, draft or card), if anywhere. */
  readonly open: (() => void) | null
  readonly actions: ReadonlyArray<CenterJobAction>
}
