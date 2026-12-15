import * as Schema from "effect/Schema";
import { Access } from "../session/Access.ts";
import { Model } from "./Model.ts";
import { PlanUsage } from "./PlanUsage.ts";
import { ProviderId } from "./ProviderId.ts";
import { Skill } from "./Skill.ts";
import { SlashCommand } from "./SlashCommand.ts";

/** An agent provider installed on this machine, and what it can do. */
export const Provider = Schema.Struct({
  id: ProviderId,
  name: Schema.String,
  /**
   * A coding agent (a harness with tools and working folders), or a quick
   * chat provider: a model API the user brings their own key for, with no
   * tools, working folders or repos, and one access level.
   */
  kind: Schema.Literals(["agent", "quick_chat"]),
  /** `unavailable` when it isn't installed or signed in; `message` says why. */
  status: Schema.Literals(["ready", "unavailable"]),
  message: Schema.NullOr(Schema.String),
  models: Schema.Array(Model),
  planUsage: Schema.optional(PlanUsage),
  access: Schema.Array(Access),
  /** Machine-wide user-invocable skills reported by this provider. */
  skills: Schema.Array(Skill),
  /** Machine-wide slash commands reported by this provider. */
  slashCommands: Schema.Array(SlashCommand),
});
export type Provider = typeof Provider.Type;
