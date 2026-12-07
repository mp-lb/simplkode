import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  mergeRepoConfig,
  REPO_CONFIG_RELATIVE_PATH,
  RepoId,
  resolveRepoSettings,
  toRepoFileConfig,
  type Repo,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import { describe, expect, it } from "vitest";
import { flushRepoConfig } from "./flushRepoConfig.ts";
import { readRepoConfig } from "./readRepoConfig.ts";
import { writeRepoConfig } from "./writeRepoConfig.ts";

const makeTempDir = () => mkdtempSync(join(tmpdir(), "simplkode-repo-cfg-"));

const makeRepo = (localPath: string, overrides?: Partial<Repo>): Repo => ({
  id: RepoId.make(crypto.randomUUID()),
  slug: "app",
  localPath,
  remote: "acme/app",
  type: "github",
  tags: [],
  emoji: "",
  description: "",
  setupCommand: "",
  pinned: false,
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-01T00:00:00.000Z",
  ...overrides,
});

describe("readRepoConfig", () => {
  it("returns missing when .simplkode/config.yaml does not exist", async () => {
    const dir = makeTempDir();
    const status = await Effect.runPromise(readRepoConfig(dir));
    expect(status).toEqual({ _tag: "missing" });
  });

  it("loads a valid config.yaml with all or a subset of fields", async () => {
    const dir = makeTempDir();
    mkdirSync(join(dir, ".simplkode"), { recursive: true });
    writeFileSync(
      join(dir, REPO_CONFIG_RELATIVE_PATH),
      [
        "slug: my-app",
        "type: github",
        "remote: acme/my-app",
        "tags:",
        "  - web",
        "  - api",
        "setupCommand: zap task worktree-setup",
        "",
      ].join("\n"),
    );

    const status = await Effect.runPromise(readRepoConfig(dir));
    expect(status).toEqual({
      _tag: "loaded",
      config: {
        slug: "my-app",
        type: "github",
        remote: "acme/my-app",
        tags: ["web", "api"],
        setupCommand: "zap task worktree-setup",
      },
    });
  });

  it("loads an empty yaml file as an empty config object", async () => {
    const dir = makeTempDir();
    mkdirSync(join(dir, ".simplkode"), { recursive: true });
    writeFileSync(join(dir, REPO_CONFIG_RELATIVE_PATH), "# comment only\n");

    const status = await Effect.runPromise(readRepoConfig(dir));
    expect(status).toEqual({ _tag: "loaded", config: {} });
  });

  it("returns invalid for malformed yaml or schema errors", async () => {
    const dir = makeTempDir();
    mkdirSync(join(dir, ".simplkode"), { recursive: true });
    writeFileSync(join(dir, REPO_CONFIG_RELATIVE_PATH), "tags: [bad tag!]\n");

    const status = await Effect.runPromise(readRepoConfig(dir));
    expect(status._tag).toBe("invalid");
  });
});

describe("mergeRepoConfig", () => {
  it("falls back to repo config for empty app fields and lets app settings override", () => {
    const dir = makeTempDir();
    const base = makeRepo(dir);
    const fileConfig = {
      remote: "acme/from-file",
      tags: ["web", "web", "api"],
      setupCommand: "zap task worktree-setup",
    };

    const inherited = mergeRepoConfig(base, fileConfig);
    expect(inherited.remote).toBe("acme/app");
    expect(inherited.tags).toEqual(["web", "api"]);
    expect(inherited.setupCommand).toBe("zap task worktree-setup");

    const overridden = mergeRepoConfig(
      makeRepo(dir, {
        tags: ["custom"],
        setupCommand: "pnpm install",
      }),
      fileConfig,
    );
    expect(overridden.tags).toEqual(["custom"]);
    expect(overridden.setupCommand).toBe("pnpm install");
  });

  it("ignores setupCommand and remote from repo config for plain folder repos", () => {
    const dir = makeTempDir();
    const folderRepo = makeRepo(dir, { type: "folder", remote: null });
    const merged = mergeRepoConfig(folderRepo, {
      remote: "acme/ignored",
      setupCommand: "pnpm install",
      tags: ["docs"],
    });
    expect(merged.remote).toBeNull();
    expect(merged.setupCommand).toBe("");
    expect(merged.tags).toEqual(["docs"]);
  });
});

describe("repo descriptions", () => {
  it("falls back to the file's description and lets the app's override it", () => {
    const dir = makeTempDir();
    const fileConfig = { description: "The marketing site" };

    expect(mergeRepoConfig(makeRepo(dir), fileConfig).description).toBe(
      "The marketing site",
    );
    expect(
      mergeRepoConfig(makeRepo(dir, { description: "The app" }), fileConfig)
        .description,
    ).toBe("The app");
  });

  it("writes a description to the file only when there is one", () => {
    const base = {
      slug: "app",
      type: "github" as const,
      remote: "acme/app",
      emoji: "",
      tags: [],
      setupCommand: "",
    };

    expect(toRepoFileConfig({ ...base, description: "  " })).not.toHaveProperty(
      "description",
    );
    expect(
      toRepoFileConfig({ ...base, description: " The app " }).description,
    ).toBe("The app");
  });
});

describe("repo emojis", () => {
  const writeConfig = (dir: string, yaml: string) => {
    mkdirSync(join(dir, ".simplkode"), { recursive: true });
    writeFileSync(join(dir, REPO_CONFIG_RELATIVE_PATH), yaml);
  };

  it("reads a single emoji from the file, skin tones and flags included", async () => {
    for (const emoji of ["🚀", "👩🏽‍💻", "🇦🇺"]) {
      const dir = makeTempDir();
      writeConfig(dir, `emoji: "${emoji}"\n`);
      const status = await Effect.runPromise(readRepoConfig(dir));
      expect(status).toEqual({ _tag: "loaded", config: { emoji } });
    }
  });

  it("rejects anything but exactly one emoji in the file", async () => {
    for (const emoji of ["🚀🚀", "rocket", ":)", " 🚀"]) {
      const dir = makeTempDir();
      writeConfig(dir, `emoji: "${emoji}"\n`);
      const status = await Effect.runPromise(readRepoConfig(dir));
      expect(status._tag).toBe("invalid");
    }
  });

  it("falls back to the file's emoji, writes it only when set", () => {
    const dir = makeTempDir();
    const fileConfig = { emoji: "📚" };

    expect(mergeRepoConfig(makeRepo(dir), fileConfig).emoji).toBe("📚");
    expect(
      mergeRepoConfig(makeRepo(dir, { emoji: "🚀" }), fileConfig).emoji,
    ).toBe("🚀");
    expect(toRepoFileConfig(makeRepo(dir))).not.toHaveProperty("emoji");
    expect(toRepoFileConfig(makeRepo(dir, { emoji: "🚀" })).emoji).toBe("🚀");
  });
});

describe("writeRepoConfig and flushRepoConfig", () => {
  it("writes clean yaml omitting empty fields and preserves existing file settings on flush", async () => {
    const dir = makeTempDir();
    const repo = makeRepo(dir, {
      slug: "simplkode",
      remote: "mp-lb/simplcode",
      tags: [],
      emoji: "",
      description: "",
      setupCommand: "",
    });

    const writtenPath = await Effect.runPromise(
      writeRepoConfig(dir, { setupCommand: "zap task worktree-setup" }),
    );
    expect(writtenPath).toBe(join(dir, REPO_CONFIG_RELATIVE_PATH));
    expect(existsSync(writtenPath)).toBe(true);

    // Flushing app settings preserves the file's setupCommand when app has none.
    await Effect.runPromise(flushRepoConfig(repo));
    const yamlText = readFileSync(writtenPath, "utf8");
    expect(yamlText).toContain("slug: simplkode");
    expect(yamlText).toContain("type: github");
    expect(yamlText).toContain("remote: mp-lb/simplcode");
    expect(yamlText).toContain("setupCommand: zap task worktree-setup");
    expect(yamlText).not.toContain("tags:");

    // Resolving the repo picks up setupCommand from the written file.
    const status = await Effect.runPromise(readRepoConfig(dir));
    expect(resolveRepoSettings(repo, status).setupCommand).toBe(
      "zap task worktree-setup",
    );
  });

  it("converts RepoContent to clean RepoFileConfig", () => {
    expect(
      toRepoFileConfig({
        slug: "docs",
        type: "folder",
        remote: null,
        tags: [],
        emoji: "",
        description: "",
        setupCommand: "pnpm install",
      }),
    ).toEqual({
      slug: "docs",
      type: "folder",
    });
  });

  it("rejects mismatched remote for type when writing", async () => {
    const dir = makeTempDir();
    const result = await Effect.runPromise(
      Effect.result(
        writeRepoConfig(dir, {
          type: "github",
          remote: "not-a-valid-github-remote",
        }),
      ),
    );
    expect(result._tag).toBe("Failure");
    if (result._tag === "Failure") {
      expect(result.failure.reason).toBe("remote_mismatch");
    }
  });
});
