import { describe, expect, it } from "vite-plus/test";
import { secretRequestNotice } from "./secretRequestNotice.ts";

describe("secretRequestNotice", () => {
  it("names the card and its outcome", () => {
    expect(secretRequestNotice("GitHub token", "pending")).toBe(
      "Asked for GitHub token: waiting for an answer.",
    );
    expect(secretRequestNotice("GitHub token", "saved")).toBe(
      "Asked for GitHub token: saved.",
    );
    expect(secretRequestNotice("GitHub token", "cancelled")).toBe(
      "Asked for GitHub token: request ended.",
    );
  });
});
