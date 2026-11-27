import { chmod, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { findExecutable } from "./findExecutable";

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "bin-"));
});

afterEach(() => rm(directory, { recursive: true, force: true }));

describe("findExecutable", () => {
  it("finds an executable on PATH", async () => {
    const file = join(directory, "simplcode-test-tool");
    await writeFile(file, "#!/bin/sh\n");
    await chmod(file, 0o755);
    expect(findExecutable("simplcode-test-tool", directory)).toBe(file);
  });

  it("returns undefined when missing", () => {
    expect(findExecutable("simplcode-missing-tool", directory)).toBeUndefined();
  });
});
