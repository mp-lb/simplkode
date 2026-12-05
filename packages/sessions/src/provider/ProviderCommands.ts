import * as Schema from "effect/Schema";
import { Skill } from "./Skill.ts";
import { SlashCommand } from "./SlashCommand.ts";

/** Skills and slash commands available for a provider, machine-wide plus any folders. */
export const ProviderCommands = Schema.Struct({
  skills: Schema.Array(Skill),
  slashCommands: Schema.Array(SlashCommand),
});
export type ProviderCommands = typeof ProviderCommands.Type;
