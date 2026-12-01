import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { expandHome } from "./expandHome.ts";

describe("expandHome", () => {
  it("takes ~ as the home folder", () => {
    expect(expandHome("~", "/home/me")).toBe(resolve("/home/me"));
    expect(expandHome("~/Work", "/home/me")).toBe(resolve("/home/me/Work"));
    expect(expandHome("~\\Work", "/home/me")).toBe(resolve("/home/me/Work"));
  });

  it("leaves other paths as they are, made absolute", () => {
    expect(expandHome("/srv/code", "/home/me")).toBe(resolve("/srv/code"));
    expect(expandHome("~other/x", "/home/me")).toBe(resolve("~other/x"));
  });
});
