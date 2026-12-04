/**
 * The GitHub repo, as `owner/repo`, that the Git remote URL `remoteUrl`
 * names, or why it doesn't name one: it must be on github.com, over https,
 * ssh or git, and name an owner and a repo, such as
 * `https://github.com/acme/app` or `ssh://git@github.com/acme/app.git`.
 */
export function githubRemoteFromUrl(
  remoteUrl: string,
): { readonly remote: string } | { readonly problem: string } {
  const url = new URL(remoteUrl);

  if (!["https:", "http:", "ssh:", "git:"].includes(url.protocol))
    return {
      problem: "A GitHub remote URL starts with https://, ssh:// or git://.",
    };

  if (!["github.com", "www.github.com"].includes(url.hostname.toLowerCase()))
    return { problem: "A GitHub repo's remote URL must be on github.com." };

  const parts = url.pathname.split("/").filter((part) => part !== "");
  const [owner, file] = parts;
  const name = file?.replace(/\.git$/, "");
  if (parts.length !== 2 || !owner || !name)
    return {
      problem:
        "A GitHub remote URL names an owner and a repo, such as https://github.com/acme/app.",
    };

  return { remote: `${owner}/${name}` };
}
