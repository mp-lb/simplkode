import type { SkillScope } from "@mp-lb/simplkode-sessions";

/** Maps a provider's raw skill scope label onto simplkode's three scopes. */
export const toSkillScope = (scope: string | undefined): SkillScope => {
  switch (scope?.trim().toLowerCase()) {
    case "user":
    case "personal":
      return "user";
    case "project":
    case "repo":
    case "repository":
    case "workspace":
    case "local":
      return "project";
    default:
      return "other";
  }
};
