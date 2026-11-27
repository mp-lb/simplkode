import { createAttachmentEnvironmentAtoms } from "@mp-lb/simplcode-client-runtime/state/attachments"
import { connectionAtomRuntime } from "~/connection/runtime"

/** T3 Code's attachment upload commands (mint an upload URL, delete a pending upload). */
export const attachmentEnvironment = createAttachmentEnvironmentAtoms(
  connectionAtomRuntime
)
