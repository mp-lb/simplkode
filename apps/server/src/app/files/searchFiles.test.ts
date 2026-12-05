import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as Effect from "effect/Effect";
import { afterEach, describe, expect, it } from "vitest";
import { searchFiles } from "./searchFiles.ts";

const tempDirs: string[] = [];

const makeDir = async () => {
  const dir = await mkdtemp(join(tmpdir(), "simplcode-search-files-"));
  tempDirs.push(dir);
  return dir;
};

afterEach(async () => {
  await Promise.all(
    tempDirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })),
  );
});

describe("searchFiles", () => {
  it("finds and ranks matching files and directories while skipping ignored dirs", async () => {
    const root = await makeDir();
    await mkdir(join(root, "src", "composer"), { recursive: true });
    await mkdir(join(root, "node_modules", "pkg"), { recursive: true });
    await writeFile(join(root, "README.md"), "# hi");
    await writeFile(join(root, "src", "composer", "MessageComposer.tsx"), "");
    await writeFile(join(root, "src", "composer", "MentionMenu.tsx"), "");
    await writeFile(join(root, "node_modules", "pkg", "MentionMenu.tsx"), "");

    const matches = await Effect.runPromise(
      searchFiles({ folders: [root], query: "mention" }),
    );

    expect(matches).toEqual([
      { folder: root, path: "src/composer/MentionMenu.tsx", kind: "file" },
    ]);
  });

  it("supports fuzzy matching across path segments and multiple folders", async () => {
    const first = await makeDir();
    const second = await makeDir();
    await mkdir(join(first, "apps", "renderer"), { recursive: true });
    await writeFile(join(first, "apps", "renderer", "DraftComposer.tsx"), "");
    await writeFile(join(second, "DraftNotes.md"), "");

    const matches = await Effect.runPromise(
      searchFiles({ folders: [first, second], query: "draftc" }),
    );

    expect(matches.map((m) => m.path)).toEqual([
      "apps/renderer/DraftComposer.tsx",
    ]);
  });
});
