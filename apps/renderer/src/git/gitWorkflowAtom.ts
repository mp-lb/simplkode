import { atom } from "jotai"
import type { GitWorkflow } from "./GitWorkflow"

/** The git action running in the git dialog, or null while it's closed. */
export const gitWorkflowAtom = atom<GitWorkflow | null>(null)
