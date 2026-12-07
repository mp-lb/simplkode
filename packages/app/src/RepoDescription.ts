import * as Schema from "effect/Schema";

/** The most characters a repo's description may have: about one sentence. */
export const REPO_DESCRIPTION_MAX_LENGTH = 200;

/**
 * What a repo is, in a sentence, such as "The simplkode desktop app".
 * Preparation reads it to pick a new chat's repos. Empty for none.
 */
export const RepoDescription = Schema.String.check(
  Schema.isMaxLength(REPO_DESCRIPTION_MAX_LENGTH),
);
export type RepoDescription = typeof RepoDescription.Type;
