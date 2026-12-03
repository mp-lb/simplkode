import { describe, expect, it } from "vitest";
import { parseJsonReply } from "./parseJsonReply.ts";

describe("parseJsonReply", () => {
  it("reads a bare JSON reply", () => {
    expect(parseJsonReply('{"label": "x", "tags": []}')).toEqual({ label: "x", tags: [] });
  });

  it("reads JSON in a code fence or among words", () => {
    expect(parseJsonReply('```json\n{"a": 1}\n```')).toEqual({ a: 1 });
    expect(parseJsonReply('Here you go: {"a": 1}. Done.')).toEqual({ a: 1 });
  });

  it("gives nothing for a reply without JSON", () => {
    expect(parseJsonReply("I can't help with that.")).toBeUndefined();
    expect(parseJsonReply(undefined)).toBeUndefined();
  });
});
