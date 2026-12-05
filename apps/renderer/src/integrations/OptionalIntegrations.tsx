import { ZapperIntegrationCard } from "./ZapperIntegrationCard"

/** Optional non-agent integrations as cards, in the same grid as agents. */
export function OptionalIntegrations() {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
      <li className="grid">
        <ZapperIntegrationCard />
      </li>
    </ul>
  )
}
