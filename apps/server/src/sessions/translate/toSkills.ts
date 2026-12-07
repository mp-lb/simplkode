import type { Skill } from "@mp-lb/simplkode-sessions";
import type { ServerProviderSkill } from "@mp-lb/simplkode-contracts";
import { toSkillScope } from "./toSkillScope.ts";

/**
 * Translates provider skills for clients: keeps only enabled, user-invocable
 * skills and deduplicates by name (case-insensitive, first entry wins).
 */
export const toSkills = (
  skills: ReadonlyArray<ServerProviderSkill> | undefined,
): Skill[] => {
  const seen = new Set<string>();
  const result: Skill[] = [];

  for (const skill of skills ?? []) {
    if (!skill.enabled || skill.userInvocable === false) continue;
    const name = skill.name.trim();
    if (name === "") continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    result.push({
      name,
      displayName: skill.displayName?.trim() || null,
      description:
        skill.shortDescription?.trim() || skill.description?.trim() || null,
      scope: toSkillScope(skill.scope),
    });
  }

  return result;
};
