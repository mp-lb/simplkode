import type { RepoPlace } from "./RepoPlace.ts";

const name = (place: RepoPlace) =>
  place.remoteUrl === null
    ? `**${place.slug}**`
    : `**${place.slug}** (${place.remoteUrl})`;

const describe = (place: RepoPlace) =>
  place.worktree
    ? `- ${name(place)}: work in \`${place.worktree.path}\`, a Git worktree on its own branch \`${place.worktree.branch}\`. The repo's main checkout is \`${place.checkout}\`; leave it alone.`
    : place.remoteUrl === null
      ? `- ${name(place)}: work in \`${place.checkout}\`, a plain folder.`
      : `- ${name(place)}: work in \`${place.checkout}\`, the repo's own checkout.`;

/** Instructions telling a session's agent which repos to work on, and where. */
export const repoInstructions = (places: ReadonlyArray<RepoPlace>) =>
  [
    "# Repos",
    "",
    places.length === 1
      ? "The user wants you to work on this repo. Make your changes there, not in this folder:"
      : "The user wants you to work on these repos. Make your changes there, not in this folder:",
    "",
    ...places.map(describe),
  ].join("\n");
