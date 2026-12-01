import * as Schema from "effect/Schema";
import { tagPattern } from "./tagPattern.ts";

/** A repo's short name, such as `simplcode`: the same characters a tag may hold. */
export const RepoSlug = Schema.String.check(Schema.isPattern(tagPattern));
export type RepoSlug = typeof RepoSlug.Type;
