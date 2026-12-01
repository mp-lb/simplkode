/**
 * Git's short SSH form, `git@github.com:acme/app.git`, as a URL
 * (`ssh://git@github.com/acme/app.git`). Anything else is returned as it is.
 */
export function sshRemoteToUrl(remote: string): string {
  const match = /^([\w.-]+@)?([\w.-]+):(?!\/\/)(.+)$/.exec(remote);
  if (!match || remote.includes("://")) return remote;
  const [, user = "", host, path] = match;
  return `ssh://${user}${host}/${path?.replace(/^\/+/, "")}`;
}
