import type { ScrollPlace } from "./ScrollPlace"

const places = new Map<string, ScrollPlace>()

/**
 * Where each chat (an agent's or a quick chat, by id) was left this run, so coming back to a chat the person had
 * scrolled up in puts them where they were. Unvisited chats follow.
 */
export const scrollMemory = {
  recall: (id: string): ScrollPlace =>
    places.get(id) ?? { follow: "following" },
  remember: (id: string, place: ScrollPlace) => {
    places.set(id, place)
  },
}
