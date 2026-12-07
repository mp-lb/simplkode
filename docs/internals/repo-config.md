# Repo config file (`.simplkode/config.yaml`)

Each repository can define its own simplkode settings in `<repo>/.simplkode/config.yaml` so shared settings (like its worktree setup command) live alongside the code rather than only in local app state. The file is meant to be the source of a repo's emoji, description, tags and setup command; the app stores only what's specific to this machine (local path, pin) and deliberate overrides.

## Schema

Defined by `RepoFileConfig` in `packages/app/src/RepoFileConfig.ts`. Every field is optional; `localPath` is machine-specific and never stored in the file.

`emoji` is exactly one emoji (skin tones, ZWJ sequences, flags and keycaps count as one; `RepoEmoji` in `packages/app/src/RepoEmoji.ts`), shown before the repo's slug on its card and chips. Anything else, such as two emoji or text, makes the file `invalid`. It's optional and picked in the repo form with the Shad emoji picker (`apps/renderer/src/components/ui/emoji-picker.tsx`, from [shad.mp-lb.dev](https://shad.mp-lb.dev/docs/components/emoji-picker)).

`description` is one sentence on what the repo is (up to 200 characters, `REPO_DESCRIPTION_MAX_LENGTH`). It's optional; preparation lists it next to the repo's slug so it can tell which repos a new chat needs.

```yaml
slug: simplkode
type: github
remote: mp-lb/simplcode
emoji: "👾"
description: The simplkode desktop app, its server and landing page
tags:
  - desktop
setupCommand: zap task worktree-setup
```

## Precedence and reads

- **App settings override repo settings.** Merging (`mergeRepoConfig` in `packages/app/src/mergeRepoConfig.ts`) uses non-empty app values first and falls back to `.simplkode/config.yaml` when app fields are empty/unset (`emoji: ""`, `description: ""`, `setupCommand: ""`, `tags: []`, `remote: null`). A non-empty app value for one of the file's settings (`REPO_OVERRIDE_FIELDS`: emoji, description, tags, setupCommand) is an **override**; an empty one **inherits** the file's.
- **The live list is merged.** The `repos` call streams `ResolvedRepo`s (`packages/app/src/ResolvedRepo.ts`): each stored repo merged with its file (`resolveRepoSettings`), plus `overrides` (which fields the app sets) and `config` (the file as last read). Everything that shows or uses repos (repo cards, chips, pickers, preparation, the organizer, worktrees) gets the values in effect. The server keeps it in `makeResolvedRepos.ts`, following the stored repos, so app changes show at once.
- **When files are read (no file watcher).** A repo's file is read when the server first sees the repo and whenever the app saves it. `refreshRepos` reads every file again: the repos dialog asks for it when it opens and whenever it switches between the list and a form, so edits made on disk show. Before acting on repo settings (`prepareSessionRepos`, `organizeDraft`, worktree calls, `exportRepos`) the server re-reads the files involved, so it never acts on stale values, and the list updates with them.
- **The old name still works.** A `.simplcode/config.yaml` from before the rename is read when `.simplkode/config.yaml` is missing, and removed when the app writes the new file ([Names from before the rename](rename-compat.md)).
- **Invalid files fail safe.** A missing file returns `missing`; malformed YAML or schema mismatches return `invalid`, are logged as a warning when read, and show in the repo form, without breaking repo operations.
- **Adding never copies the file.** Discovery (`findRepos`) and adding by path (`inspectRepoPath`) read a folder's file for its `slug`, `type` (including `folder`) and `remote`, and leave emoji, description, tags and setupCommand empty, so the file stays the live source until a value is overridden in the app.

## UI and flushing

- **Adding a repo starts with its path** (`AddRepo.tsx`, `RepoPathStep.tsx`). The `inspectRepoPath` RPC reads the folder's `.simplkode/config.yaml` (else its checkout) for its slug, type and remote; the file's other settings show in the form as inherited (read-only, with the file's values), so a repo whose file covers everything only needs confirming. Only what the user changes is saved, as overrides. A folder another repo already uses is flagged.
- **Fields from the file are read-only until overridden.** Each of emoji, description, setup command and tags that the file sets shows the file's value disabled, labelled **from config.yaml**, with an **Override** button (`OverrideControls.tsx`, `repoFieldMode.ts`). Overriding makes it editable, starting from the file's value and labelled **overrides config.yaml**, with **Reset to config.yaml** to go back. A field the file doesn't set is a plain field. Saving drops overrides that only repeat the file's value (`withoutFileCopies.ts`), so overriding without changing anything leaves the field inherited. `RepoConfigNotice.tsx` says whether the file is in use or couldn't be read.
- **Editing** (`RepoForm.tsx`) starts from the repo's overrides (`editFormValues.ts`), with inherited fields empty, so saving keeps them inherited. Emptying a field also clears its override.
- **Write config.yaml** (in the form, or a repo card's right-click menu; `flushRepoConfig` RPC / `flushRepoOverrides.ts`) merges app settings over any existing `.simplkode/config.yaml`, writes `<repo>/.simplkode/config.yaml` without committing (`flushRepoConfig.ts`), then clears the app's overrides, since the file now holds them.
- The CLI script `apps/server/scripts/flushRepoConfigs.ts` (exposed via `zap task flush-repo-configs -- ...`) flushes configured repos from simplkode's SQLite database in batch, supporting `--repo`, `--exclude`, `--setup-command`, `--detect-zap`, and `--dry-run`. It reads the database read-only, so it leaves the app's overrides in place: clear them afterwards (for example with an export whose `overrides` are emptied, then an import).

## Export and import

Exporting the repo list ([app.md](app.md#export-and-import)) writes each repo's settings in effect, so the export (such as the Forum backup) is a complete, readable record, plus `overrides`: which of them the app sets. Importing stores only those overrides and leaves the rest empty, so they keep coming from `.simplkode/config.yaml` and a restore never turns file values into overrides. On a machine where a repo isn't checked out yet, its inherited settings appear once its file is there.

## Pins

Repos can be pinned from a repo card's right-click menu (`pinRepo` RPC). The pin is stored in `app_repos.pinned` next to the local path, since both are specific to this machine. It is never written to `.simplkode/config.yaml`, but it is part of a repo list export. Pinned repos sort first everywhere repos are listed (`sortRepos`).
