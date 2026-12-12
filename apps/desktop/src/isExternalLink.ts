import { linkKind } from "@mp-lb/simplkode-core";

/**
 * True for links the system should open: web pages and email, and other
 * apps' schemes (such as `agent-browser://`) that the system has a handler
 * for. Never `javascript:`, `file:` and the like (see `linkKind`).
 */
export const isExternalLink = (
  url: string,
  hasHandler: (url: string) => boolean,
): boolean => {
  const kind = linkKind(url);
  return kind === "web" || (kind === "custom" && hasHandler(url));
};
