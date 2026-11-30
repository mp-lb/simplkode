/** `tags` with `tag` added at the end, unless it's there already in any case. */
export const addTag = (tags: ReadonlyArray<string>, tag: string) =>
  tags.some((other) => other.toLowerCase() === tag.toLowerCase())
    ? tags
    : [...tags, tag]
