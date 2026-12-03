import { Search } from "lucide-react"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group"

/** The search box above the repos, filtering them as the user types. */
export function RepoSearch({
  query,
  onChange,
}: {
  query: string
  onChange: (query: string) => void
}) {
  return (
    <InputGroup className="max-w-sm">
      <InputGroupAddon>
        <Search />
      </InputGroupAddon>
      <InputGroupInput
        autoFocus
        type="search"
        aria-label="Search repos"
        placeholder="Search repos"
        value={query}
        onChange={(event) => onChange(event.target.value)}
      />
    </InputGroup>
  )
}
