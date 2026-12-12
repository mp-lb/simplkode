import { describe, expect, it } from "vitest";
import { canOpenBrowser } from "./canOpenBrowser.ts";

describe("canOpenBrowser", () => {
  it("opens one on a desktop", () => {
    expect(canOpenBrowser({}, "darwin")).toBe(true);
    expect(canOpenBrowser({ WAYLAND_DISPLAY: "wayland-0" }, "linux")).toBe(
      true,
    );
  });

  it("doesn't over SSH or without a display", () => {
    expect(canOpenBrowser({ SSH_CONNECTION: "1 2 3 4" }, "darwin")).toBe(false);
    expect(canOpenBrowser({}, "linux")).toBe(false);
  });
});
