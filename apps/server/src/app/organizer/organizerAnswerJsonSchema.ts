/** `OrganizerAnswer` as a JSON Schema, for models that can be held to one. */
export const organizerAnswerJsonSchema: Record<string, unknown> = {
  type: "object",
  properties: {
    ready: { type: "boolean" },
    label: { type: "string" },
    tags: { type: "array", items: { type: "string" } },
  },
  required: ["ready", "label", "tags"],
  additionalProperties: false,
};
