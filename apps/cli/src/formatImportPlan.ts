import type { RepoImportPlan } from "@mp-lb/simplcode-app";

/**
 * Lists what an import changed, or with `dryRun` would change: one line per
 * added, updated (with its fields) and removed repo, then a count of those
 * already the same.
 */
export const formatImportPlan = (plan: RepoImportPlan, dryRun: boolean) => {
  const lines = [
    ...plan.added.map((slug) => `+ ${slug}`),
    ...plan.updated.map(
      ({ slug, fields }) => `~ ${slug} (${fields.join(", ")})`,
    ),
    ...plan.removed.map((slug) => `- ${slug}`),
  ];

  const changes = lines.length;

  const summary = [
    `${plan.added.length} added`,
    `${plan.updated.length} updated`,
    `${plan.removed.length} removed`,
    `${plan.unchanged} unchanged`,
  ].join(", ");

  const verdict =
    changes === 0
      ? "Nothing to change"
      : dryRun
        ? "Dry run, nothing changed"
        : "Imported";

  return [...lines, `${verdict}: ${summary}.`].join("\n");
};
