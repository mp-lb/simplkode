import { describe, expect, it } from "vite-plus/test";
import {
  THREAD_HISTORY_PAGE_POLICY,
  THREAD_HISTORY_SNAPSHOT_ROW_LIMIT,
} from "../../engine/readModels/threadHistoryPaging.ts";
import { feedWindow } from "./feedWindow.ts";

describe("feedWindow", () => {
  it("is T3's snapshot window with no earlier pages", () => {
    expect(feedWindow(0)).toEqual({
      rowLimit: THREAD_HISTORY_SNAPSHOT_ROW_LIMIT,
      policy: THREAD_HISTORY_PAGE_POLICY,
    });
  });

  it("widens by an older page's turns, rows and bytes per page", () => {
    const { rowLimit, policy } = feedWindow(2);
    expect(policy.maxUserTurns).toBe(10 + 2 * 20);
    expect(policy.maxTurnItems).toBe(500 * 3);
    expect(policy.maxItems).toBe(75 * 3);
    expect(policy.maxEncodedBytes).toBe(
      THREAD_HISTORY_PAGE_POLICY.maxEncodedBytes * 3,
    );
    expect(rowLimit).toBe(500 * 3 + 2);
  });
});
