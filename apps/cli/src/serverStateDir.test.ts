import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { serverStateDir } from "./serverStateDir.ts";

const nothing = () => false;

describe("serverStateDir", () => {
  it("uses the given server home", () => {
    expect(serverStateDir({ home: "/tmp/home", dev: true })).toBe(
      "/tmp/home/userdata",
    );
  });

  it("follows Electron's userData folder on each platform", () => {
    expect(
      serverStateDir({
        dev: false,
        platform: "linux",
        env: {},
        exists: nothing,
      }),
    ).toBe(join(homedir(), ".config", "simplkode", "server", "userdata"));

    expect(
      serverStateDir({
        dev: true,
        platform: "linux",
        env: { XDG_CONFIG_HOME: "/xdg" },
        exists: nothing,
      }),
    ).toBe(join("/xdg", "simplkode dev", "server", "userdata"));

    expect(
      serverStateDir({
        dev: false,
        platform: "darwin",
        env: {},
        exists: nothing,
      }),
    ).toBe(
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
        exists: nothing,
      }),
    ).toBe(join("C:/AppData", "simplkode", "server", "userdata"));
  });

  it("falls back to the folder's name before the rename when only it exists", () => {
    const legacy = join("/xdg", "Simplcode Dev");

    expect(
      serverStateDir({
        dev: true,
        platform: "linux",
        env: { XDG_CONFIG_HOME: "/xdg" },
        exists: (path) => path === legacy,
      }),
    ).toBe(join(legacy, "server", "userdata"));
  });

  it("prefers the current folder when both exist", () => {
    expect(
      serverStateDir({
        dev: false,
        platform: "linux",
        env: { XDG_CONFIG_HOME: "/xdg" },
        exists: () => true,
      }),
    ).toBe(join("/xdg", "simplkode", "server", "userdata"));
  });
});
