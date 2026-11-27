import { mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createFileSessionStore } from "./createFileSessionStore";

const session = {
  id: "s1",
  title: "Test",
  providerId: "claude",
  cwd: "/work",
  status: "idle" as const,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  providerSessionId: null,
  items: [],
};

let directory: string;
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "sessions-"));
});

afterEach(() => rm(directory, { recursive: true, force: true }));

describe("createFileSessionStore", () => {
  it("loads nothing before anything is saved", async () => {
    const store = createFileSessionStore(join(directory, "missing"));
    expect(await store.loadAll()).toEqual([]);
  });

  it("saves and loads sessions", async () => {
    const store = createFileSessionStore(directory);
    await Promise.all([
      store.save(session),
      store.save({ ...session, title: "Renamed" }),
    ]);

    expect(await store.loadAll()).toEqual([{ ...session, title: "Renamed" }]);
    expect(await readdir(directory)).toEqual(["s1.json"]);
  });

  it("skips files that are not valid sessions", async () => {
    await writeFile(join(directory, "bad.json"), JSON.stringify({ id: 1 }));
    expect(await createFileSessionStore(directory).loadAll()).toEqual([]);
  });
});
