import type { SessionLabels } from "@mp-lb/simplkode-app"
import { useRecent } from "./useRecent"

const tagsOf = (labels: SessionLabels) => labels.tags

/** The tags new chats were started with most, and most lately. */
export const useRecentTags = () => useRecent(tagsOf)
