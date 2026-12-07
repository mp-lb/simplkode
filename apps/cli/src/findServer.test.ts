import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findServer } from "./findServer.ts";

const stateDir = (runtime: object | null, token: Buffer | null) => {
  const dir = mkdtempSync(join(tmpdir(), "simplkode-cli-"));
  if (runtime)
    writeFileSync(join(dir, "server-runtime.json"), JSON.stringify(runtime));

  if (token) {
    mkdirSync(join(dir, "secrets"));
    writeFileSync(join(dir, "secrets", "cli-token.bin"), token);
  }

  return dir;
};

const running = { pid: process.pid, origin: "http://127.0.0.1:1234" };

describe("findServer", () => {
  it("gives the server's address and the CLI's token as hex", () => {
    expect(findServer(stateDir(running, Buffer.from([0xab, 0x01])))).toEqual({
      httpBaseUrl: "http://127.0.0.1:1234",
      token: "ab01",
    });
  });

  it("says the app isn't running when there's no server", () => {
    expect(() => findServer(stateDir(null, null))).toThrow(
      /simplkode isn't running/,
    );
  });

  it("says the app isn't running when its process is gone", () => {
    // Pids this high are beyond any OS's limit.
    const gone = { ...running, pid: 2 ** 30 };
    expect(() => findServer(stateDir(gone, Buffer.from([1])))).toThrow(
      /simplkode isn't running/,
    );
  });

  it("asks for an update when the app has no CLI token", () => {
    expect(() => findServer(stateDir(running, null))).toThrow(/Update the app/);
  });
});
