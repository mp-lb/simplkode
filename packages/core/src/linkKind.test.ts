import { describe, expect, it } from "vitest";
import { linkKind } from "./linkKind";

describe("linkKind", () => {
  it("knows web and email links", () => {
    expect(linkKind("https://github.com/mp-lb/simplkode")).toBe("web");
    expect(linkKind("http://localhost:3000/")).toBe("web");
    expect(linkKind("mailto:someone@example.com?subject=Hi")).toBe("web");
  });

  it("knows other apps' schemes", () => {
    expect(linkKind("agent-browser://637l")).toBe("custom");
    expect(linkKind("Zoommtg://zoom.us/join")).toBe("custom");
  });

  it("rejects links that could run or reveal local things", () => {
    expect(linkKind("file:///etc/passwd")).toBeNull();
    expect(linkKind("javascript:alert(1)")).toBeNull();
    expect(linkKind("JavaScript:alert(1)")).toBeNull();
    expect(linkKind("data:text/html,<script>")).toBeNull();
    expect(linkKind("smb://server/share")).toBeNull();
    expect(linkKind("http:evil")).toBeNull();
  });

  it("rejects relative links", () => {
    expect(linkKind("notes.md")).toBeNull();
    expect(linkKind("/etc/passwd")).toBeNull();
    expect(linkKind("#top")).toBeNull();
  });
});
