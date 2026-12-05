import * as Schema from "effect/Schema";
import { SkillScope } from "./SkillScope.ts";

/** A user-invocable skill a provider offers, triggered with `$name` or `/`. */
export const Skill = Schema.Struct({
  name: Schema.NonEmptyString,
  /** Alternate label when a plugin formats the skill name; null otherwise. */
  displayName: Schema.NullOr(Schema.String),
  description: Schema.NullOr(Schema.String),
  scope: SkillScope,
});
export type Skill = typeof Skill.Type;
