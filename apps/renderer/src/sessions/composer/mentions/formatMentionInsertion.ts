import type { MentionItem } from "./MentionItem"

const formatFileReference = (path: string): string =>
  /\s/.test(path) ? `@"${path.replace(/["\\]/g, "\\$&")}"` : `@${path}`

/**
 * Formats the plain-text token inserted into the composer for a chosen mention,
 * always ending with a space so the user can keep typing right away.
 */
export const formatMentionInsertion = (item: MentionItem): string => {
  if (item.type === "skill") {
    return `$${item.skill.name} `
  }

  if (item.type === "command") {
    return `/${item.command.name} `
  }

  const qualified = item.folderLabel
    ? `${item.folderLabel}/${item.path}`
    : item.path

  return `${formatFileReference(qualified)} `
}
