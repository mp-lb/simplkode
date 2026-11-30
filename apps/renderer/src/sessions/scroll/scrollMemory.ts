import type { SessionId } from "@mp-lb/simplcode-sessions"
import type { ScrollPlace } from "./ScrollPlace"

const places = new Map<SessionId, ScrollPlace>()

/**
 * Where each chat was left this run, so coming back to a chat the person had
 * scrolled up in puts them where they were. Unvisited chats follow.
 */
export const scrollMemory = {
  recall: (id: SessionId): ScrollPlace =>
    places.get(id) ?? { follow: "following" },
  remember: (id: SessionId, place: ScrollPlace) => {
    places.set(id, place)
  },
}
