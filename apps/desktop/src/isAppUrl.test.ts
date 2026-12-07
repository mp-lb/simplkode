import { describe, expect, it } from "vitest";
import { isAppUrl } from "./isAppUrl";

describe("isAppUrl", () => {
  it("allows the dev server origin only", () => {
    const appUrl = "http://localhost:5173";
    expect(isAppUrl("http://localhost:5173/settings", appUrl)).toBe(true);
    expect(isAppUrl("http://localhost:5174/", appUrl)).toBe(false);
    expect(isAppUrl("https://example.com/", appUrl)).toBe(false);
  });

  it("allows files inside the bundled renderer only", () => {
    const appUrl =
      "file:///opt/simplkode/resources/app.asar/dist/renderer/index.html";

    expect(
      isAppUrl(
        "file:///opt/simplkode/resources/app.asar/dist/renderer/index.html#x",
        appUrl,
      ),
    ).toBe(true);

    expect(isAppUrl("file:///etc/passwd", appUrl)).toBe(false);
    expect(isAppUrl("https://example.com/", appUrl)).toBe(false);
  });
});
