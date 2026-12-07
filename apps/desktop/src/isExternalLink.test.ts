import { describe, expect, it } from "vitest";

import { isExternalLink } from "./isExternalLink";

describe("isExternalLink", () => {
  it("accepts web and email links", () => {
    expect(isExternalLink("https://github.com/mp-lb/simplcode")).toBe(true);
    expect(isExternalLink("http://localhost:3000/")).toBe(true);
    expect(isExternalLink("mailto:someone@example.com?subject=Hi")).toBe(true);
  });

  it("rejects links that could run or reveal local things", () => {
    expect(isExternalLink("file:///etc/passwd")).toBe(false);
    expect(isExternalLink("javascript:alert(1)")).toBe(false);
    expect(isExternalLink("smb://server/share")).toBe(false);
  });
});
