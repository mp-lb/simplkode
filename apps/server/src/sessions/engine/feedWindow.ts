import {
  THREAD_HISTORY_MAX_RAW_TURNS,
  THREAD_HISTORY_PAGE_POLICY,
  THREAD_HISTORY_SNAPSHOT_ROW_LIMIT,
  type ThreadHistoryPagePolicy,
} from "../../engine/readModels/threadHistoryPaging.ts";

/** How many user turns each earlier page adds, as T3's older history pages do. */
const EARLIER_PAGE_USER_TURNS = 20;

/**
 * The history window for a thread read with `earlierPages` pages before its
 * most recent one: T3's snapshot window, widened by one older page's worth of
 * turns, rows and bytes per page.
 */
export const feedWindow = (
  earlierPages: number,
): { readonly rowLimit: number; readonly policy: ThreadHistoryPagePolicy } => {
  if (earlierPages <= 0)
    return {
      rowLimit: THREAD_HISTORY_SNAPSHOT_ROW_LIMIT,
      policy: THREAD_HISTORY_PAGE_POLICY,
    };
  const pages = earlierPages + 1;
  const maxTurnItems = THREAD_HISTORY_PAGE_POLICY.maxTurnItems * pages;
  return {
    // One row past the window shows whether there is more.
    rowLimit: maxTurnItems + 2,
    policy: {
      maxUserTurns:
        THREAD_HISTORY_PAGE_POLICY.maxUserTurns +
        EARLIER_PAGE_USER_TURNS * earlierPages,
      maxItems: THREAD_HISTORY_PAGE_POLICY.maxItems * pages,
      maxTurnItems,
      maxEncodedBytes: THREAD_HISTORY_PAGE_POLICY.maxEncodedBytes * pages,
      maxRawTurns: THREAD_HISTORY_MAX_RAW_TURNS * pages,
    },
  };
};
