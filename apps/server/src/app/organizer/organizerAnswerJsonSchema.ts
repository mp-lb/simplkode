/** `OrganizerAnswer` as a JSON Schema, for models that can be held to one. */
export const organizerAnswerJsonSchema: Record<string, unknown> = {
  type: "object",
  properties: {
    label: { type: "string" },
    tags: { type: "array", items: { type: "string" } },
    repos: { type: "array", items: { type: "string" } },
    worktrees: { type: "boolean" },
  },
  required: ["label", "tags", "repos", "worktrees"],
  additionalProperties: false,
};
