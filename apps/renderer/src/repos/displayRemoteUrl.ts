/** A remote URL as shown to the user: without its scheme or a trailing `.git`. */
export const displayRemoteUrl = (url: string): string =>
  url.replace(/^[a-z][a-z0-9+.-]*:\/\//i, "").replace(/(\.git)?\/?$/, "")
