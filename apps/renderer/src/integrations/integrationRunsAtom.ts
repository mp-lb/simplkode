import type { IntegrationId } from "@mp-lb/simplcode-app"
import { atom } from "jotai"
import type { IntegrationRun } from "./IntegrationRun"

/**
 * Each integration's latest run. It lives outside the dialogs, so a run
 * keeps going (and keeps its log) when the integration center closes, and
 * the setup wizard shows the same runs.
 */
export const integrationRunsAtom = atom<
  Partial<Record<IntegrationId, IntegrationRun>>
>({})
