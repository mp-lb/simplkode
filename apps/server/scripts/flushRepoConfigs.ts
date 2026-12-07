import { existsSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { parseArgs } from "node:util";
import {
  mergeRepoConfig,
  Repo,
  repoTypeTraits,
  Tag,
  toRepoFileConfig,
  type RepoFileConfig,
} from "@mp-lb/simplkode-app";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { expandHome } from "../src/app/repos/expandHome.ts";
import { flushRepoConfig } from "../src/app/repos/flushRepoConfig.ts";
import { readRepoConfig } from "../src/app/repos/readRepoConfig.ts";
import { repoConfigPath } from "../src/app/repos/repoConfigPath.ts";
import { appFolder } from "./dev/appFolder.ts";

interface Row {
  readonly id: string;
  readonly slug: string;
  readonly localPath: string;
  readonly remote: string | null;
  readonly type: string;
  readonly emoji: string;
  readonly description: string;
  readonly tagsJson: string;
  readonly setupCommand: string;
  readonly createdAt: string;
  readonly updatedAt: string;
}

const Tags = Schema.fromJsonString(Schema.Array(Tag));
const decodeRepo = Schema.decodeUnknownSync(Repo);

const usage = `Usage: flush-repo-configs [options]

Writes configured simplkode repo settings out to <repo>/.simplkode/config.yaml
without committing anything.

Options:
  --db <path>             SQLite database path (default: ~/Documents/simplkode/state.sqlite)
  --dev                   Use ~/Documents/simplkode dev/state.sqlite
  --repo <slug>           Only flush the given repo slug (repeatable, case-insensitive)
  --exclude <slug>        Skip the given repo slug (repeatable, case-insensitive)
  --setup-command <cmd>   Override worktree setupCommand for matched worktree-capable repos
  --detect-zap            If no setupCommand is set, infer from zap.yaml (worktree-setup / setup / install)
  --dry-run               Print what would be written without touching disk
  -h, --help              Show this help
`;

const readReposFromDb = (dbPath: string): ReadonlyArray<Repo> => {
  const database = new DatabaseSync(dbPath, { readOnly: true });
  try {
    const rows = database
      .prepare(
        `SELECT id, slug, local_path AS "localPath", remote,
           type, emoji, description, tags_json AS "tagsJson", setup_command AS "setupCommand",
           created_at AS "createdAt", updated_at AS "updatedAt"
         FROM app_repos
         ORDER BY lower(slug)`,
      )
      .all() as unknown as ReadonlyArray<Row>;
    return rows.flatMap((row) => {
      try {
        return [
          decodeRepo({
            id: row.id,
            slug: row.slug,
            localPath: row.localPath,
            remote: row.remote,
            type: row.type,
            emoji: row.emoji,
            description: row.description,
            tags: Schema.decodeUnknownSync(Tags)(row.tagsJson),
            setupCommand: row.setupCommand,
            // Pins stay on this machine and never reach the file.
            pinned: false,
            createdAt: row.createdAt,
            updatedAt: row.updatedAt,
          }),
        ];
      } catch {
        return [];
      }
    });
  } finally {
    database.close();
  }
};

const detectZapSetupCommand = (localPath: string): string | null => {
  const zapFile = join(expandHome(localPath), "zap.yaml");
  if (!existsSync(zapFile)) return null;
  try {
    const parsed = parseYaml(readFileSync(zapFile, "utf8")) as {
      readonly tasks?: Record<string, unknown>;
    } | null;
    const tasks = parsed?.tasks;
    if (!tasks || typeof tasks !== "object") return null;
    if ("worktree-setup" in tasks) return "zap task worktree-setup";
    if ("setup" in tasks) return "zap task setup";
    if ("install" in tasks) return "zap task install";
    return null;
  } catch {
    return null;
  }
};

const rawArgs = process.argv.slice(2);
const args = rawArgs[0] === "--" ? rawArgs.slice(1) : rawArgs;

const { values } = parseArgs({
  args,
  options: {
    db: { type: "string" },
    dev: { type: "boolean", default: false },
    repo: { type: "string", multiple: true, default: [] },
    exclude: { type: "string", multiple: true, default: [] },
    "setup-command": { type: "string" },
    "detect-zap": { type: "boolean", default: false },
    "dry-run": { type: "boolean", default: false },
    help: { type: "boolean", short: "h", default: false },
  },
  allowPositionals: false,
});

if (values.help) {
  console.log(usage);
  process.exit(0);
}

const dbPath = expandHome(
  values.db ??
    join(
      appFolder(join(homedir(), "Documents"), { dev: values.dev }),
      "state.sqlite",
    ),
);

if (!existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

const includeSlugs = new Set(values.repo.map((s) => s.toLowerCase()));
const excludeSlugs = new Set(values.exclude.map((s) => s.toLowerCase()));

const repos = readReposFromDb(dbPath).filter((repo) => {
  const key = repo.slug.toLowerCase();
  if (includeSlugs.size > 0 && !includeSlugs.has(key)) return false;
  if (excludeSlugs.has(key)) return false;
  return true;
});

const program = Effect.gen(function* () {
  let written = 0;
  let skipped = 0;

  for (const repo of repos) {
    const dir = expandHome(repo.localPath);
    if (!existsSync(dir)) {
      console.log(`skip ${repo.slug}: folder missing (${dir})`);
      skipped++;
      continue;
    }

    const existing = yield* readRepoConfig(repo.localPath);
    const merged = mergeRepoConfig(
      repo,
      existing._tag === "loaded" ? existing.config : null,
    );

    const overrides: { setupCommand?: string } = {};
    if (repoTypeTraits[repo.type].worktrees) {
      if (values["setup-command"] !== undefined) {
        overrides.setupCommand = values["setup-command"];
      } else if (values["detect-zap"] && merged.setupCommand.trim() === "") {
        const detected = detectZapSetupCommand(repo.localPath);
        if (detected !== null) overrides.setupCommand = detected;
      }
    }

    if (values["dry-run"]) {
      const next: RepoFileConfig = toRepoFileConfig({
        ...merged,
        setupCommand: overrides.setupCommand ?? merged.setupCommand,
      });
      console.log(`--- ${repoConfigPath(repo.localPath)} ---`);
      console.log(stringifyYaml(next).trimEnd());
      written++;
      continue;
    }

    const path = yield* flushRepoConfig(repo, overrides);
    console.log(`wrote ${path}`);
    written++;
  }

  console.log(
    `${values["dry-run"] ? "would write" : "wrote"} ${written}, skipped ${skipped}`,
  );
});

await Effect.runPromise(program);
