import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { newPkce } from "./newPkce.ts";

describe("newPkce", () => {
  it("makes an S256 challenge of a fresh verifier", () => {
    const first = newPkce();
    expect(first.challenge).toBe(
      createHash("sha256").update(first.verifier).digest("base64url"),
    );

    expect(newPkce().verifier).not.toBe(first.verifier);
  });
});
