import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { serverStateDir } from "./serverStateDir.ts";

describe("serverStateDir", () => {
  it("uses the given server home", () => {
    expect(serverStateDir({ home: "/tmp/home", dev: true })).toBe(
      "/tmp/home/userdata",
    );
  });

  it("follows Electron's userData folder on each platform", () => {
    expect(serverStateDir({ dev: false, platform: "linux", env: {} })).toBe(
      join(homedir(), ".config", "simplkode", "server", "userdata"),
    );

    expect(
      serverStateDir({
        dev: true,
        platform: "linux",
        env: { XDG_CONFIG_HOME: "/xdg" },
      }),
    ).toBe(join("/xdg", "simplkode dev", "server", "userdata"));

    expect(serverStateDir({ dev: false, platform: "darwin", env: {} })).toBe(
      join(
        homedir(),
        "Library",
        "Application Support",
        "simplkode",
        "server",
        "userdata",
      ),
    );

    expect(
      serverStateDir({
        dev: false,
        platform: "win32",
        env: { APPDATA: "C:/AppData" },
      }),
    ).toBe(join("C:/AppData", "simplkode", "server", "userdata"));
  });
});
