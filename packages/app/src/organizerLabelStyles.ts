/** Starting points for how the organizer labels sessions, each a paragraph of instructions. */
export const organizerLabelStyles = [
  {
    id: "plain",
    label: "Plain",
    text: 'Give each agent a short, plain, lowercase label that says what it\'s for, like "add todo button" or "fix login redirect".',
  },
  {
    id: "playful",
    label: "Playful",
    text: 'Give each agent a short, fun, lowercase label I\'ll remember, like "cli chaos", "http 403 incident" or "frontend bonanza".',
  },
  {
    id: "pirate",
    label: "Pirate",
    text: 'Give each agent a short, lowercase, pirate-themed label I\'ll remember, like "kraken in the cli" or "mutiny on the login page". Don\'t reuse a pirate word another agent has.',
  },
  {
    id: "sci-fi",
    label: "Sci-fi",
    text: 'Give each agent a short, lowercase, sci-fi-themed label I\'ll remember, like "warp core login" or "cli first contact". Don\'t reuse a sci-fi word another agent has.',
  },
] as const;
