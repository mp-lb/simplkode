import type { ProviderRequestKind } from "@mp-lb/simplcode-contracts";

/** What each kind of approval asks for. */
export const approvalTitles: Record<ProviderRequestKind, string> = {
  command: "Run this command?",
  "file-change": "Make this file change?",
  "file-read": "Read this file?",
  permission: "Grant this permission?",
  "mcp-elicitation": "Give this app access?",
};
