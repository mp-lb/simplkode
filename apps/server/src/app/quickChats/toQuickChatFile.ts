import type { QuickChat } from "@mp-lb/simplcode-app";
import type { QuickChatFile } from "./QuickChatFile.ts";

/** What's stored of a quick chat. */
export const toQuickChatFile = ({
  answering: _answering,
  ...chat
}: QuickChat): QuickChatFile => ({ version: 1, ...chat });
