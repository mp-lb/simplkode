const pattern = /^[A-Za-z0-9-]+\/(?!\.\.?$)[A-Za-z0-9._-]+$/;

/**
 * Why `remote` isn't a GitHub repo, or null if it is: it's the repo's
 * owner and name, such as `acme/app`.
 */
export function githubRemoteProblem(remote: string): string | null {
  return pattern.test(remote) && !remote.endsWith(".git")
    ? null
    : "A GitHub repo is its owner and name, such as acme/app.";
}
