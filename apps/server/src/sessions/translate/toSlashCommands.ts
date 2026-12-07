import type { SlashCommand } from "@mp-lb/simplkode-sessions";
import type { ServerProviderSlashCommand } from "@mp-lb/simplkode-contracts";

/**
 * Translates provider slash commands for clients: omits `/plan` (which
 * simplkode refuses) and deduplicates by name (case-insensitive).
 */
export const toSlashCommands = (
  commands: ReadonlyArray<ServerProviderSlashCommand> | undefined,
): SlashCommand[] => {
  const seen = new Set<string>();
  const result: SlashCommand[] = [];

  for (const command of commands ?? []) {
    const name = command.name.trim().replace(/^\/+/, "");
    if (name === "") continue;
    const key = name.toLowerCase();
    if (key === "plan" || seen.has(key)) continue;
    seen.add(key);

    result.push({
      name,
      description: command.description?.trim() || null,
      hint: command.input?.hint?.trim() || null,
    });
  }

  return result;
};
