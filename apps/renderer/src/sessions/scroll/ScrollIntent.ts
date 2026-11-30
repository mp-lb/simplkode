/**
 * Which way the person last tried to move the transcript, if they just did.
 * "unknown" is input with no direction, such as touch or a scrollbar drag.
 */
export type ScrollIntent = "up" | "down" | "unknown" | null
