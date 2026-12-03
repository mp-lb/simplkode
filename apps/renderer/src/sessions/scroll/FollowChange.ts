/** A time the transcript started or stopped following, and why. */
export type FollowChange = {
  following: boolean
  reason: string
  /** When, in ms since the epoch. */
  at: number
}
