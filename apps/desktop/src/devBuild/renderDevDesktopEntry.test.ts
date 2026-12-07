import { describe, expect, it } from "vitest";
import { renderDevDesktopEntry } from "./renderDevDesktopEntry";

describe("renderDevDesktopEntry", () => {
  it("renders a hidden entry matching the window's app id", () => {
    const entry = renderDevDesktopEntry({
      name: "simplkode dev",
      appId: "simplkode-dev",
      icon: "/repo/apps/desktop/dev-assets/icon-dev.png",
    });

    expect(entry).toContain("Name=simplkode dev\n");
    expect(entry).toContain(
      "Icon=/repo/apps/desktop/dev-assets/icon-dev.png\n",
    );

    expect(entry).toContain("NoDisplay=true\n");
    expect(entry).toContain("StartupWMClass=simplkode-dev\n");
  });
});
