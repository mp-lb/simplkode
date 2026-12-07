import type { RepoImportPlan } from "@mp-lb/simplkode-app"

/** The repos an import adds, updates (with the fields) and removes. */
export function ImportPlanList({ plan }: { plan: RepoImportPlan }) {
  const rows = [
    ...plan.added.map((slug) => ({ key: `+${slug}`, text: `Add ${slug}` })),
    ...plan.updated.map(({ slug, fields }) => ({
      key: `~${slug}`,
      text: `Update ${slug}: ${fields.join(", ")}`,
    })),
    ...plan.removed.map((slug) => ({
      key: `-${slug}`,
      text: `Delete ${slug}`,
    })),
  ]

  return (
    <div className="flex flex-col gap-2">
      {rows.length === 0 ? (
        <p className="text-muted-foreground">Nothing to change.</p>
      ) : (
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {rows.map((row) => (
            <li key={row.key}>{row.text}</li>
          ))}
        </ul>
      )}
      {plan.unchanged > 0 ? (
        <p className="text-muted-foreground">
          {plan.unchanged} {plan.unchanged === 1 ? "repo is" : "repos are"}{" "}
          already the same.
        </p>
      ) : null}
    </div>
  )
}
