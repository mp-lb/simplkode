/** How many other agents' labels the organizer is shown, newest first. */
const OTHER_LABELS_SHOWN = 200;

/**
 * The organizer's prompt: name and tag one agent, following the user's
 * instructions, unlike the other agents' labels, reusing tags in use. It may
 * pass while the conversation doesn't say what the agent is for, unless
 * `mustDecide`.
 */
export function buildOrganizerPrompt(input: {
  readonly instructions: string;
  readonly conversation: string;
  readonly otherLabels: ReadonlyArray<string>;
  readonly tagsInUse: ReadonlyArray<string>;
  readonly mustDecide: boolean;
}): string {
  const instructions =
    input.instructions.trim() ||
    "None. Use a short, plain, lowercase label, and only tags already in use that clearly fit.";
  const others = input.otherLabels.slice(0, OTHER_LABELS_SHOWN);
  return `You organize a developer's AI coding agents, so they can tell them apart at a glance in a long list and remember what each was for weeks later.

Give the agent below a label (its name) and tags, following the user's instructions.

Rules:
- The label is at most 40 characters. Name what the agent is for, not how it should work.
- The label must differ from every label under "Other agents", so the two can't be confused.
- Prefer tags already in use over new tags that mean the same. A tag holds only letters, numbers, - and _. Use no tags when none fit.
- ${
    input.mustDecide
      ? "Decide now: set ready to true and give your best label, even if the conversation is vague."
      : 'If the conversation doesn\'t yet say what the agent is for (a greeting, "hi", an unexplained link or attachment), set ready to false with an empty label and no tags. Otherwise set ready to true.'
  }
- The user's instructions win over these rules, except for the length limit.

Reply with only JSON: {"ready": boolean, "label": string, "tags": string[]}

The user's instructions:
${instructions}

Tags in use: ${input.tagsInUse.length > 0 ? input.tagsInUse.join(", ") : "none yet"}

Other agents:
${others.length > 0 ? others.map((label) => `- ${label}`).join("\n") : "none yet"}

The agent's conversation so far:
${input.conversation}`;
}
