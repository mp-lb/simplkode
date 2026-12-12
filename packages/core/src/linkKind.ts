const WEB_OR_EMAIL = /^(?:https?:\/\/|mailto:)/i;
const SCHEME = /^([a-z][a-z0-9+.-]*):/i;

// Schemes that could run code, reveal local files or reach into the browser
// or network shares. Links using them are never opened.
const BLOCKED_SCHEMES = new Set([
  "about",
  "blob",
  "chrome",
  "chrome-extension",
  "data",
  "devtools",
  "file",
  "filesystem",
  "ftp",
  "javascript",
  "nfs",
  "sftp",
  "smb",
  "ssh",
  "vbscript",
  "view-source",
  "ws",
  "wss",
]);

/**
 * What a link is, for opening it with the system: a web page or email
 * (`web`), another app's own scheme such as `agent-browser://637l`
 * (`custom`, opened only when the system has a handler for it), or null for
 * anything that must never be opened (`javascript:`, `file:`, relative links).
 */
export const linkKind = (url: string): "web" | "custom" | null => {
  if (WEB_OR_EMAIL.test(url)) return "web";
  const scheme = SCHEME.exec(url)?.[1]?.toLowerCase();
  if (scheme === undefined || scheme === "http" || scheme === "https")
    return null;
  return BLOCKED_SCHEMES.has(scheme) ? null : "custom";
};
