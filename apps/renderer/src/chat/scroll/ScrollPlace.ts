/**
 * Where a transcript sits. Following keeps the newest entry in view; once the
 * person scrolls away it is released and stays where they left it.
 */
export type ScrollPlace =
  | { follow: "following" }
  | { follow: "released"; scrollTop: number }
