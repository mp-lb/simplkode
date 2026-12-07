# Repo config file (`.simplcode/config.yaml`)

Each repository can define its own Simplcode settings in `<repo>/.simplcode/config.yaml` so shared settings (like its worktree setup command) live alongside the code rather than only in local app state.

## Schema

Defined by `RepoFileConfig` in `packages/app/src/RepoFileConfig.ts`. Every field is optional; `localPath` is machine-specific and never stored in the file.

`emoji` is exactly one emoji (skin tones, ZWJ sequences, flags and keycaps count as one; `RepoEmoji` in `packages/app/src/RepoEmoji.ts`), shown before the repo's slug on its card and chips. Anything else, such as two emoji or text, makes the file `invalid`. It's optional and picked in the repo form with the Shad emoji picker (`apps/renderer/src/components/ui/emoji-picker.tsx`, from [shad.mp-lb.dev](https://shad.mp-lb.dev/docs/components/emoji-picker)).

`description` is one sentence on what the repo is (up to 200 characters, `REPO_DESCRIPTION_MAX_LENGTH`). It's optional; preparation lists it next to the repo's slug so it can tell which repos a new chat needs.

```yaml
slug: simplcode
type: github
remote: mp-lb/simplcode
emoji: "🎼"
description: The Simplcode desktop app, its server and landing page
tags:
  - desktop
setupCommand: zap task worktree-setup
```

## Precedence and reads

- **App settings override repo settings.** Merging (`mergeRepoConfig` in `packages/app/src/mergeRepoConfig.ts`) uses non-empty app values first and falls back to `.simplcode/config.yaml` when app fields are empty/unset (`emoji: ""`, `description: ""`, `setupCommand: ""`, `tags: []`, `remote: null`).
- **On-demand reads, no file watcher.** The live `repos` list stays backed by SQLite so it does not jitter on disk edits. Whenever the server actually acts on repo settings — `prepareSessionRepos`, `organizeDraft`, `worktreeHandlers`, and `findRepos` — it reads `<localPath>/.simplcode/config.yaml` fresh off disk (`readRepoConfig` / `resolveRepo`).
- **Invalid files fail safe.** A missing file returns `missing`; malformed YAML or schema mismatches return `invalid` and are logged as a warning without breaking repo operations.
- **Discovery (`findRepos`).** Folders with `.simplcode/config.yaml` are inspected for `slug`, `type` (including `folder`), `remote` and `emoji` (copied so the repo list, which reads the database, can show it). `description`, `tags` and `setupCommand` are left empty in the app database on add so `.simplcode/config.yaml` stays the live source of truth until overridden in the app.

## UI and flushing

- **Adding a repo starts with its path** (`AddRepo.tsx`, `RepoPathStep.tsx`). The `inspectRepoPath` RPC reads the folder's `.simplcode/config.yaml` (else its checkout) and the form opens filled in from it, so a repo whose file covers everything only needs confirming. A folder another repo already uses is flagged.
- Opening a repo in `RepoForm` calls `repoConfig` once to check `<repo>/.simplcode/config.yaml` and shows whether settings come from or override the repo file (`RepoConfigNotice.tsx`, `repoConfigHints.ts`).
- **Write config.yaml** (in the form, or a repo card's right-click menu; `flushRepoConfig` RPC / `apps/server/src/app/repos/flushRepoConfig.ts`) merges app settings over any existing `.simplcode/config.yaml` and writes `<repo>/.simplcode/config.yaml` without committing.
- The CLI script `apps/server/scripts/flushRepoConfigs.ts` (exposed via `zap task flush-repo-configs -- ...`) flushes configured repos from Simplcode's SQLite database in batch, supporting `--repo`, `--exclude`, `--setup-command`, `--detect-zap`, and `--dry-run`.

## Export and import

Exporting the repo list ([app.md](app.md#export-and-import)) writes the app's own values only. Anything left empty in the app still comes from `.simplcode/config.yaml` after an import, as it did before, so the file and the export don't need to repeat each other.

## Pins

Repos can be pinned from a repo card's right-click menu (`pinRepo` RPC). The pin is stored in `app_repos.pinned` next to the local path, since both are specific to this machine. It is never written to `.simplcode/config.yaml`, but it is part of a repo list export. Pinned repos sort first everywhere repos are listed (`sortRepos`).
