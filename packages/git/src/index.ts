/**
 * Git on this machine: runs the `git` the PATH finds and reads what the
 * app needs from a checkout. Repo types build on it (see `repo-core`).
 */
export { checkoutKind, type CheckoutKind } from "./checkoutKind.ts";
export { GitError } from "./GitError.ts";
export { remoteUrl } from "./remoteUrl.ts";
export { runGit } from "./runGit.ts";
export { sshRemoteToUrl } from "./sshRemoteToUrl.ts";
