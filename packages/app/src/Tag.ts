import * as Schema from "effect/Schema";
import { tagPattern } from "./tagPattern.ts";

/** A word the user files a session under, such as `bug` or `client-x`. */
export const Tag = Schema.String.check(Schema.isPattern(tagPattern));
export type Tag = typeof Tag.Type;
