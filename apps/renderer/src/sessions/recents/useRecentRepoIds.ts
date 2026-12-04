import type { SessionLabels } from "@mp-lb/simplcode-app"
import { useRecent } from "./useRecent"

const repoIdsOf = (labels: SessionLabels) => labels.repos.map((repo) => repo.id)

/**
 * The ids of the repos new chats were started with most, and most lately.
 * One may since have been removed.
 */
export const useRecentRepoIds = () => useRecent(repoIdsOf)
