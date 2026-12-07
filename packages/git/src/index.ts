/**
 * Git on this machine: runs the `git` the PATH finds, reads what the app
 * needs from a checkout, clones, syncs and commits, and adds and removes worktrees. Repo types build on it (see `repo-core`).
 */
export { addWorktree } from "./addWorktree.ts";
export { cloneRepo } from "./cloneRepo.ts";
export { commitAll } from "./commitAll.ts";
export type { CommitOutcome } from "./CommitOutcome.ts";
export { deleteBranch } from "./deleteBranch.ts";
export { checkoutKind, type CheckoutKind } from "./checkoutKind.ts";
export { GitError } from "./GitError.ts";
export { isDirty } from "./isDirty.ts";
export type { GitChange, GitCommit, GitStatus } from "./GitStatus.ts";
export { listWorktrees, type GitWorktree } from "./listWorktrees.ts";
export { readStatus } from "./readStatus.ts";
export { remoteUrl } from "./remoteUrl.ts";
export { removeWorktree } from "./removeWorktree.ts";
export { runGit } from "./runGit.ts";
export { sshRemoteToUrl } from "./sshRemoteToUrl.ts";
export { syncBranch } from "./syncBranch.ts";
export type { SyncOutcome } from "./SyncOutcome.ts";
