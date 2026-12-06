import { useQuickChatProviders } from "../quickChats/data/useQuickChatProviders"
import { QuickChatKeyCard } from "./QuickChatKeyCard"

/** The quick chat providers as cards, in the same grid as agents. */
export function QuickChatProviders() {
  const providers = useQuickChatProviders()

  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-3">
      {providers.map((provider) => (
        <li key={provider.id} className="grid">
          <QuickChatKeyCard provider={provider} />
        </li>
      ))}
    </ul>
  )
}
