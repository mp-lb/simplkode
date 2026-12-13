/** Something the agent waits on before it carries on, and when it wakes, if that's known. */
export type PendingWait = {
  readonly id: string
  readonly label: string
  readonly wakesAt: number | null
}
