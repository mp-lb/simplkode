import { describe, expect, it } from "vitest";
import { tidyPinnedTags } from "./tidyPinnedTags.ts";

describe("tidyPinnedTags", () => {
  it("keeps the first of any duplicates, in order", () => {
    expect(tidyPinnedTags(["b", "a", "b"])).toEqual(["b", "a"]);
  });

  it("keeps no more than fit", () => {
    expect(
      tidyPinnedTags(["a", "b", "c", "d", "e", "f", "g", "h", "i", "j"]),
    ).toEqual(["a", "b", "c", "d", "e", "f", "g", "h", "i"]);
  });
});
