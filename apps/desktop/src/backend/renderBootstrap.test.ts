import { describe, expect, it } from "vitest";
import { renderBootstrap } from "./renderBootstrap";

describe("renderBootstrap", () => {
  it("writes one line of the server's desktop bootstrap JSON", () => {
    const line = renderBootstrap({
      port: 4100,
      home: "/data",
      dataDir: "/docs/simplkode",
      token: "abc",
      platform: "linux",
    });

    expect(line.endsWith("\n")).toBe(true);
    expect(JSON.parse(line)).toMatchObject({
      mode: "desktop",
      port: 4100,
      simplkodeHome: "/data",
      dataDir: "/docs/simplkode",
      desktopBootstrapToken: "abc",
    });
  });

  it("has the server read PATH from a login shell except on Windows", () => {
    const prepared = (platform: NodeJS.Platform) =>
      JSON.parse(
        renderBootstrap({
          port: 1,
          home: "/h",
          dataDir: "/d",
          token: "t",
          platform,
        }),
      ).shellEnvironmentPrepared;

    expect(prepared("linux")).toBe(false);
    expect(prepared("darwin")).toBe(false);
    expect(prepared("win32")).toBe(true);
  });
});
