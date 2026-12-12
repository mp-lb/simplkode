import type {
  ChatAttachment,
  ChatFileAttachment,
  ChatImageAttachment,
  ChatMessage,
} from "../types"

const isKnown = (
  attachment: ChatAttachment
): attachment is ChatImageAttachment | ChatFileAttachment =>
  attachment.type === "image" || attachment.type === "file"

/**
 * A sent message's attachments as files for the composer, fetched from their
 * URLs, as T3 Code's `prepareRevertedMessageAttachments` does before a rewind.
 * Throws when one can't be fetched, so the rewind doesn't lose it.
 */
export async function restoreAttachments(
  message: ChatMessage
): Promise<File[]> {
  return Promise.all(
    (message.attachments ?? []).filter(isKnown).map(async (attachment) => {
      const url = attachment.previewUrl
      if (url === undefined)
        throw new Error(`Can't load ${attachment.name} here.`)
      const response = await fetch(url)
      if (!response.ok) throw new Error(`Couldn't load ${attachment.name}.`)
      return new File([await response.blob()], attachment.name, {
        type: attachment.mimeType,
      })
    })
  )
}
