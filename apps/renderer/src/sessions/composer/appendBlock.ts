/** Adds `block` after `text`, a blank line between them when text is there. */
export function appendBlock(text: string, block: string): string {
  if (text.trim() === "") return block
  return `${text.replace(/\s+$/, "")}\n\n${block}`
}
