import { describe, expect, it } from "vitest";
import { renderDevDesktopEntry } from "./renderDevDesktopEntry";

describe("renderDevDesktopEntry", () => {
  it("renders a hidden entry matching the window's app id", () => {
    const entry = renderDevDesktopEntry({
      name: "Simplcode Dev",
      appId: "simplcode-dev",
      icon: "/repo/apps/desktop/dev-assets/icon-dev.png",
    });

    expect(entry).toContain("Name=Simplcode Dev\n");
    expect(entry).toContain(
      "Icon=/repo/apps/desktop/dev-assets/icon-dev.png\n",
    );

    expect(entry).toContain("NoDisplay=true\n");
    expect(entry).toContain("StartupWMClass=simplcode-dev\n");
  });
});
