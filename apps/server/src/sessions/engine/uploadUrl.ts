import type { AttachmentCreateUploadUrlInput } from "@mp-lb/simplcode-contracts";
import { issueAttachmentUploadUrl } from "../../assets/AttachmentUpload.ts";

/** A signed URL the client POSTs an attachment's bytes to. */
export const uploadUrl = (input: AttachmentCreateUploadUrlInput) =>
  issueAttachmentUploadUrl(input);
