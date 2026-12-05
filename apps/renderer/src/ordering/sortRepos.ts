import { compareNames } from "./compareNames"

/**
 * `repos` in the order the app shows them: pinned ones first, then by slug,
 * alphabetical, ignoring case.
 */
export const sortRepos = <
  T extends { readonly slug: string; readonly pinned?: boolean },
>(
  repos: ReadonlyArray<T>
): T[] =>
  [...repos].sort(
    (a, b) =>
      Number(b.pinned ?? false) - Number(a.pinned ?? false) ||
      compareNames(a.slug, b.slug)
  )
