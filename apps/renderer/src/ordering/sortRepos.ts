import { compareNames } from "./compareNames"

/** `repos` in the order the app shows them: by slug, alphabetical, ignoring case. */
export const sortRepos = <T extends { readonly slug: string }>(
  repos: ReadonlyArray<T>
): T[] => [...repos].sort((a, b) => compareNames(a.slug, b.slug))
