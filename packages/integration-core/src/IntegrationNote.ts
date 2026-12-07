import type { IntegrationEvent } from "@mp-lb/simplkode-app";

/** What an action reports as it goes; the runner adds the rest of the events. */
export type IntegrationNote = Extract<
  IntegrationEvent,
  { readonly _tag: "progress" | "output" | "url" | "terminal" }
>;
