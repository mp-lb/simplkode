import { describe, expect, it } from "vitest";
import { tidyTags } from "./tidyTags.ts";

describe("tidyTags", () => {
  it("keeps valid tags once, written as the tags in use are", () => {
    expect(tidyTags(["Bug", "bug", "#feature", "acme corp"], ["bug"])).toEqual([
      "bug",
      "feature",
      "acme-corp",
    ]);
  });

  it("drops tags with characters a tag can't hold, and keeps at most five", () => {
    expect(
      tidyTags(["a/b", "", "one", "two", "three", "four", "five", "six"], []),
    ).toEqual(["one", "two", "three", "four", "five"]);
  });
});
