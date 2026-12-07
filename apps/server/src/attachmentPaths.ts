// @effect-diagnostics nodeBuiltinImport:off
import * as NodePath from "node:path";

import { findChatFolder } from "./chats/findChatFolder.ts";

// simplkode: a sent attachment's id starts with its session's id, and it's stored in that
// chat's folder (chats/<provider>/<id>/attachments). The chats folder sits beside the
// uploads folder (`attachmentsDir`), which keeps uploads not yet sent.
const SENT_ATTACHMENT_SESSION_ID =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-[0-9a-f]{8}-/i;

function attachmentsRootFor(attachmentsDir: string, relativePath: string): string {
  const sessionId = relativePath.match(SENT_ATTACHMENT_SESSION_ID)?.[1]?.toLowerCase();
  if (sessionId === undefined) return attachmentsDir;
  const folder = findChatFolder(NodePath.join(attachmentsDir, "..", "chats"), sessionId);
  return folder === null ? attachmentsDir : NodePath.join(folder, "attachments");
}

export function normalizeAttachmentRelativePath(rawRelativePath: string): string | null {
  const normalized = NodePath.normalize(rawRelativePath).replace(/^[/\\]+/, "");
  if (normalized.length === 0 || normalized.startsWith("..") || normalized.includes("\0")) {
    return null;
  }
  return normalized.replace(/\\/g, "/");
}

export function resolveAttachmentRelativePath(input: {
  readonly attachmentsDir: string;
  readonly relativePath: string;
}): string | null {
  const normalizedRelativePath = normalizeAttachmentRelativePath(input.relativePath);
  if (!normalizedRelativePath) {
    return null;
  }

  const attachmentsRoot = NodePath.resolve(
    attachmentsRootFor(input.attachmentsDir, normalizedRelativePath),
  );
  const filePath = NodePath.resolve(NodePath.join(attachmentsRoot, normalizedRelativePath));
  if (!filePath.startsWith(`${attachmentsRoot}${NodePath.sep}`)) {
    return null;
  }
  return filePath;
}
