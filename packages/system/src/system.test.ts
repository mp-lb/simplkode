import { mkdtempSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { currentPlatform } from "./currentPlatform.ts";
import { findExecutable } from "./findExecutable.ts";
import { perPlatform } from "./perPlatform.ts";

const posixOnly = process.platform === "win32" ? it.skip : it;

describe("perPlatform", () => {
  it("picks this platform's way", async () => {
    const platform = currentPlatform()!;
    expect(
      await Effect.runPromise(perPlatform("do it", { [platform]: "mine" })),
    ).toBe("mine");
  });

  it("fails as unsupported_platform when this platform has no way", async () => {
    const error = await Effect.runPromise(
      Effect.flip(perPlatform("juggle", {})),
    );

    expect(error.reason).toBe("unsupported_platform");
    expect(error.message).toMatch(/^Simplcode can't juggle on /);
  });
});

describe("findExecutable", () => {
  posixOnly(
    "finds a runnable file in an extra folder, and skips plain files",
    async () => {
      const folder = mkdtempSync(join(tmpdir(), "simplcode-system-"));
      writeFileSync(join(folder, "tool"), "#!/bin/sh\n");
      chmodSync(join(folder, "tool"), 0o755);
      writeFileSync(join(folder, "plain"), "");
      expect(await Effect.runPromise(findExecutable("tool", [folder]))).toBe(
        join(folder, "tool"),
      );

      expect(
        await Effect.runPromise(findExecutable("plain", [folder])),
      ).toBeNull();

      expect(
        await Effect.runPromise(findExecutable("no-such-tool-anywhere")),
      ).toBeNull();
    },
  );
});
