import { repoTypeTraits, type FoundRepo } from "@mp-lb/simplcode-app"
import { Button } from "@/components/ui/button"

/**
 * A folder that could be a repo: one click adds it, or it says why it can't
 * be. Under its name: its remote, or else its type (say, a plain folder).
 */
export function FoundRepoRow({
  found,
  busy,
  onAdd,
}: {
  found: FoundRepo
  busy: boolean
  onAdd: () => void
}) {
  return (
    <li className="flex items-center justify-between gap-3 px-2 py-1.5">
      <span className="flex min-w-0 flex-col">
        <span className={found.repo ? "font-medium" : "text-muted-foreground"}>
          {found.name}
        </span>
        <span className="truncate text-muted-foreground">
          {found.repo
            ? (found.repo.remoteUrl ?? repoTypeTraits[found.repo.type].label)
            : found.problem}
        </span>
      </span>
      {found.repo ? (
        <Button size="xs" variant="outline" disabled={busy} onClick={onAdd}>
          Add
        </Button>
      ) : null}
    </li>
  )
}
