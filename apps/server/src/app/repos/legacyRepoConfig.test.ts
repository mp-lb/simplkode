import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { readRepoConfig } from "./readRepoConfig.ts";
import { writeRepoConfig } from "./writeRepoConfig.ts";

const repoWith = (files: Record<string, string>) => {
  const dir = mkdtempSync(join(tmpdir(), "simplkode-legacy-cfg-"));
  for (const [folder, yaml] of Object.entries(files)) {
    mkdirSync(join(dir, folder), { recursive: true });
    writeFileSync(join(dir, folder, "config.yaml"), yaml);
  }
  return dir;
};

describe("a repo config from before the rename", () => {
  it("is read when only .simplcode/config.yaml exists", async () => {
    const dir = repoWith({ ".simplcode": "slug: old\n" });

    expect(await Effect.runPromise(readRepoConfig(dir))).toEqual({
      _tag: "loaded",
      config: { slug: "old" },
    });
  });

  it("gives way to .simplkode/config.yaml when both exist", async () => {
    const dir = repoWith({
      ".simplcode": "slug: old\n",
      ".simplkode": "slug: new\n",
    });

    expect(await Effect.runPromise(readRepoConfig(dir))).toEqual({
      _tag: "loaded",
      config: { slug: "new" },
    });
  });

  it("is removed, with its folder, when the current file is written", async () => {
    const dir = repoWith({ ".simplcode": "slug: old\n" });

    await Effect.runPromise(writeRepoConfig(dir, { slug: "new" }));

    expect(existsSync(join(dir, ".simplcode"))).toBe(false);
    expect(await Effect.runPromise(readRepoConfig(dir))).toEqual({
      _tag: "loaded",
      config: { slug: "new" },
    });
  });
});
