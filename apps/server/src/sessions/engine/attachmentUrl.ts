import type { ChatAttachmentId } from "@mp-lb/simplcode-contracts";
import { issueAssetUrl } from "../../assets/AssetAccess.ts";

/** A signed, expiring URL for an attachment's bytes. */
export const attachmentUrl = (attachmentId: ChatAttachmentId) =>
  issueAssetUrl({ resource: { _tag: "attachment", attachmentId } });
