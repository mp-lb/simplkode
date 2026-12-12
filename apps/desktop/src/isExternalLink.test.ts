import { describe, expect, it } from "vitest";

import { isExternalLink } from "./isExternalLink";

const handled = () => true;
const unhandled = () => false;

describe("isExternalLink", () => {
  it("accepts web and email links", () => {
    expect(
      isExternalLink("https://github.com/mp-lb/simplkode", unhandled),
    ).toBe(true);

    expect(isExternalLink("http://localhost:3000/", unhandled)).toBe(true);
    expect(
      isExternalLink("mailto:someone@example.com?subject=Hi", unhandled),
    ).toBe(true);
  });

  it("accepts other apps' schemes only when the system handles them", () => {
    expect(isExternalLink("agent-browser://637l", handled)).toBe(true);
    expect(isExternalLink("agent-browser://637l", unhandled)).toBe(false);
  });

  it("rejects links that could run or reveal local things", () => {
    expect(isExternalLink("file:///etc/passwd", handled)).toBe(false);
    expect(isExternalLink("javascript:alert(1)", handled)).toBe(false);
    expect(isExternalLink("smb://server/share", handled)).toBe(false);
  });
});
