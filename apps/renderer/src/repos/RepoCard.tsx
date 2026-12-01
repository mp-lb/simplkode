import type { Repo } from "@mp-lb/simplcode-app"
import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

/**
 * One repo as a card; clicking anywhere on it opens its editor. Its tag area
 * always has room for three rows of tags (three 20px badges and two 4px
 * gaps), tags or not, and grows past that; the grid it sits in stretches
 * the other cards in its row to match.
 */
export function RepoCard({ repo, onEdit }: { repo: Repo; onEdit: () => void }) {
  return (
    <Card
      size="sm"
      className="relative hover:bg-muted has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-ring"
    >
      <CardHeader>
        <CardTitle className="truncate">
          <button
            type="button"
            className="outline-none after:absolute after:inset-0"
            onClick={onEdit}
          >
            {repo.slug}
          </button>
        </CardTitle>
        <CardDescription className="truncate">{repo.localPath}</CardDescription>
      </CardHeader>
      <CardContent className="flex-1">
        <ul
          aria-label={`${repo.slug}'s tags`}
          className="flex min-h-17 flex-wrap content-start gap-1"
        >
          {repo.tags.map((tag) => (
            <li key={tag}>
              <Badge variant="secondary">{tag}</Badge>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
