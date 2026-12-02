/** Starting points for how the organizer tags sessions, each a paragraph of instructions. */
export const organizerTagSchemes = [
  {
    id: "work",
    label: "Type of work",
    text: `Tag each agent with the kind of work it is:
- incident: something is broken in production
- bug: a bug from the backlog
- feature: building something new
- review: reviewing someone else's code`,
  },
  {
    id: "clients",
    label: "Clients",
    text: "Tag each agent with the client it's for, one tag per client, like acme or globex. Leave it untagged when the client isn't clear.",
  },
  {
    id: "projects",
    label: "Teams and projects",
    text: "Tag each agent with the team or project it belongs to, like payments, mobile-app or q3-migration.",
  },
  {
    id: "none",
    label: "No tags",
    text: "Don't add tags; I'll tag agents myself.",
  },
] as const;
