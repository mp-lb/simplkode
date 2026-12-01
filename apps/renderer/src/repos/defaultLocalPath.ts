/** Where a repo goes by default: `<folder>/<slug>`, or "" without a folder or slug. */
export const defaultLocalPath = (folder: string | null, slug: string) =>
  folder && slug.trim() !== ""
    ? `${folder.replace(/\/+$/, "")}/${slug.trim()}`
    : ""
