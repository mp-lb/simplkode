import { applyFeedEvent, type FeedState } from "@mp-lb/simplcode-sessions";
import { describe, expect, it } from "vite-plus/test";

import { diffFeed } from "./diffFeed.ts";

const row = (id: string, position: number, text: string) =>
  ({
    position,
    item: { id, type: "assistant_message", text },
  }) as unknown as FeedState["visibleTurnItems"][number];

const state = (
  rows: FeedState["visibleTurnItems"],
  runs: FeedState["runs"] = [],
): FeedState => ({
  visibleTurnItems: rows,
  runs,
  attempts: [],
  nodes: [],
  plans: [],
  attachmentUrls: {},
});

const replay = (previous: FeedState, next: FeedState) =>
  diffFeed(previous, next).reduce<FeedState | null>(applyFeedEvent, previous);

describe("diffFeed", () => {
  it("starts with a snapshot", () => {
    const next = state([row("a", 0, "Hi")]);
    expect(diffFeed(null, next)).toEqual([{ type: "snapshot", state: next }]);
  });

  it("sends only the turn items that changed, were added or left", () => {
    const previous = state([row("a", 0, "Hi"), row("b", 1, "Hel")]);
    const next = state([row("b", 1, "Hello"), row("c", 2, "More")]);

    expect(diffFeed(previous, next)).toEqual([
      {
        type: "items",
        upserted: [row("b", 1, "Hello"), row("c", 2, "More")],
        removed: ["a"],
      },
    ]);
    expect(replay(previous, next)).toEqual(next);
  });

  it("sends the structure when runs change", () => {
    const previous = state([]);
    const runs = [{ id: "r1" }] as unknown as FeedState["runs"];
    const next = state([], runs);

    expect(diffFeed(previous, next)).toEqual([
      { type: "structure", runs, attempts: [], nodes: [], plans: [] },
    ]);
    expect(replay(previous, next)).toEqual(next);
  });

  it("sends nothing when nothing changed", () => {
    const previous = state([row("a", 0, "Hi")]);
    expect(diffFeed(previous, state([row("a", 0, "Hi")]))).toEqual([]);
  });
});
