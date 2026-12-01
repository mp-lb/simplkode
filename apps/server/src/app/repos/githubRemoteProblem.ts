/**
 * Why `remoteUrl` isn't a GitHub repo's address, or null if it is: it must
 * be on github.com, over https, ssh or git, and name an owner and a repo,
 * such as `https://github.com/acme/app` or `ssh://git@github.com/acme/app.git`.
 */
export function githubRemoteProblem(remoteUrl: string): string | null {
  const url = new URL(remoteUrl);

  if (!["https:", "http:", "ssh:", "git:"].includes(url.protocol))
    return "A GitHub remote URL starts with https://, ssh:// or git://.";

  if (!["github.com", "www.github.com"].includes(url.hostname.toLowerCase()))
    return "A GitHub repo's remote URL must be on github.com.";

  const parts = url.pathname.split("/").filter((part) => part !== "");
  const [owner, name] = parts;
  if (parts.length !== 2 || !owner || !name || name === ".git")
    return "A GitHub remote URL names an owner and a repo, such as https://github.com/acme/app.";

  return null;
}
