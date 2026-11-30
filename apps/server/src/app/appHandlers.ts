import { AppRpcs } from "@mp-lb/simplcode-app";
import type { SessionLabelsStore } from "./makeSessionLabels.ts";

/** The app's calls, answered from its own stores. */
export const appHandlers = (deps: { readonly labels: SessionLabelsStore }) =>
  AppRpcs.of({
    labels: () => deps.labels.changes,
    snooze: ({ id, until }) => deps.labels.snooze(id, until),
    settle: ({ id, settled }) => deps.labels.settle(id, settled),
  });
