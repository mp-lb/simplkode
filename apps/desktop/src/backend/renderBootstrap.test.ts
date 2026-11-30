import { describe, expect, it } from "vitest";
import { renderBootstrap } from "./renderBootstrap";

describe("renderBootstrap", () => {
  it("writes one line of the server's desktop bootstrap JSON", () => {
    const line = renderBootstrap({
      port: 4100,
      home: "/data",
      dataDir: "/docs/Simplcode",
      token: "abc",
    });

    expect(line.endsWith("\n")).toBe(true);
    expect(JSON.parse(line)).toMatchObject({
      mode: "desktop",
      port: 4100,
      simplcodeHome: "/data",
      dataDir: "/docs/Simplcode",
      desktopBootstrapToken: "abc",
    });
  });
});
