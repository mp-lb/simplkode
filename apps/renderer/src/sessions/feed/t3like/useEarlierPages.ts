import type { SessionId } from "@mp-lb/simplkode-sessions"
import { useState } from "react"
import type { EarlierPages } from "./EarlierPages"

/** How many earlier history pages the feed asks for; back to none in another session. */
export function useEarlierPages(id: SessionId): EarlierPages {
  const [requested, setRequested] = useState({ id, pages: 0 })
  const pages = requested.id === id ? requested.pages : 0
  return {
    pages,
    loadEarlier: () => setRequested({ id, pages: pages + 1 }),
  }
}
