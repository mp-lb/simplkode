import { describe, expect, it } from "vitest";
import { renderBootstrap } from "./renderBootstrap";

describe("renderBootstrap", () => {
  it("writes one line of T3's desktop bootstrap JSON on loopback", () => {
    const line = renderBootstrap({ port: 4100, home: "/data", token: "abc" });

    expect(line.endsWith("\n")).toBe(true);
    expect(JSON.parse(line)).toMatchObject({
      mode: "desktop",
      port: 4100,
      host: "127.0.0.1",
      t3Home: "/data",
      desktopBootstrapToken: "abc",
      tailscaleServeEnabled: false,
    });
  });
});
