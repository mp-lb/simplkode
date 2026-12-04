import { sortTags } from "../../ordering/sortTags"

/** `tags` with `tag` added in order, unless it's there already in any case. */
export const addTag = (tags: ReadonlyArray<string>, tag: string) =>
  tags.some((other) => other.toLowerCase() === tag.toLowerCase())
    ? tags
    : sortTags([...tags, tag])
