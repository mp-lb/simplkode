/** True for links the system should open: web pages (http or https) and email (mailto). */
export const isExternalLink = (url: string): boolean =>
  /^(?:https?:\/\/|mailto:)/i.test(url);
