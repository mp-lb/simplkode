import * as Schema from "effect/Schema";

/** Where a provider skill comes from: the user's machine, a project folder, or elsewhere. */
export const SkillScope = Schema.Literals(["user", "project", "other"]);
export type SkillScope = typeof SkillScope.Type;
