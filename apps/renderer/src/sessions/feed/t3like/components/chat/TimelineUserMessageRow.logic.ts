import { type ChatFileAttachment } from "../../types";
import { msg } from "gt-react";
import { m, type MessageResolver } from "~/i18n/messages";

// Modified from T3 Code: preview annotation images went with context chips.

export function userMessageFileLabel(
  file: Pick<ChatFileAttachment, "name" | "source">,
  resolve: MessageResolver = m,
) {
  return file.source?._tag === "pasted-text" ? resolve(msg("Pasted text")) : file.name;
}
