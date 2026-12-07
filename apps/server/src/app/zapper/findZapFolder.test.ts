import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { afterEach, describe, expect, it } from "vitest";
import { findZapFolder } from "./findZapFolder.ts";

const folders: string[] = [];

afterEach(async () => {
  await Promise.all(
    folders.splice(0).map((folder) => rm(folder, { recursive: true, force: true })),
  );
});

const makeTempDir = async () => {
  const folder = await mkdtemp(join(tmpdir(), "simplkode-zap-"));
  folders.push(folder);
  return folder;
};

describe("findZapFolder", () => {
  it("returns the folder when zap.yaml or zap.yml is present", async () => {
    const yamlDir = await makeTempDir();
    await writeFile(join(yamlDir, "zap.yaml"), "project: demo\n");
    expect(await Effect.runPromise(findZapFolder(yamlDir, null))).toBe(yamlDir);

    const ymlDir = await makeTempDir();
    await writeFile(join(ymlDir, "zap.yml"), "project: demo\n");
    expect(await Effect.runPromise(findZapFolder(ymlDir, null))).toBe(ymlDir);
  });

  it("prefers the worktree path over the repo checkout", async () => {
    const checkoutDir = await makeTempDir();
    const worktreeDir = await makeTempDir();
    await writeFile(join(worktreeDir, "zap.yaml"), "project: demo\n");

    expect(
      await Effect.runPromise(findZapFolder(checkoutDir, worktreeDir)),
    ).toBe(worktreeDir);
  });

  it("returns null when there is no zap file or the folder does not exist", async () => {
    const emptyDir = await makeTempDir();
    expect(await Effect.runPromise(findZapFolder(emptyDir, null))).toBeNull();
    expect(
      await Effect.runPromise(findZapFolder(join(emptyDir, "missing"), null)),
    ).toBeNull();
  });
});
