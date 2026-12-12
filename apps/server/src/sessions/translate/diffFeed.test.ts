import { applyFeedEvent, type FeedState } from "@mp-lb/simplkode-sessions";
import { describe, expect, it } from "vite-plus/test";

import { diffFeed } from "./diffFeed.ts";

const row = (id: string, position: number, text: string) =>
  ({
    position,
    item: { id, type: "assistant_message", text },
  }) as unknown as FeedState["visibleTurnItems"][number];

const thread = { id: "t1" } as unknown as FeedState["thread"];

const state = (
  rows: FeedState["visibleTurnItems"],
  runs: FeedState["runs"] = [],
): FeedState => ({
  thread,
  visibleTurnItems: rows,
  runs,
  attempts: [],
  nodes: [],
  plans: [],
  providerSessions: [],
  providerThreads: [],
  providerTurns: [],
  checkpoints: [],
  hasMoreHistory: false,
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
      {
        type: "structure",
        thread,
        runs,
        attempts: [],
        nodes: [],
        plans: [],
        providerSessions: [],
        providerThreads: [],
        providerTurns: [],
        checkpoints: [],
        hasMoreHistory: false,
      },
    ]);
    expect(replay(previous, next)).toEqual(next);
  });

  it("sends the structure when a provider turn changes", () => {
    const previous = state([]);
    const providerTurns = [
      { id: "p1", status: "running" },
    ] as unknown as FeedState["providerTurns"];
    const next = { ...state([]), providerTurns };

    expect(diffFeed(previous, next)).toMatchObject([
      { type: "structure", providerTurns },
    ]);
    expect(replay(previous, next)).toEqual(next);
  });

  it("sends the structure when older history appears or is all loaded", () => {
    const previous = state([]);
    const next = { ...state([]), hasMoreHistory: true };

    expect(diffFeed(previous, next)).toMatchObject([
      { type: "structure", hasMoreHistory: true },
    ]);
    expect(replay(previous, next)).toEqual(next);
  });

  it("sends nothing when nothing changed", () => {
    const previous = state([row("a", 0, "Hi")]);
    expect(diffFeed(previous, state([row("a", 0, "Hi")]))).toEqual([]);
  });
});
