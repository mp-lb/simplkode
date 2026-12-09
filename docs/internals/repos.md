# Repos

How simplkode models a repo, what syncs between machines, and how it finds each repo on disk.

> **Status: planned.** This is the agreed design. The code doesn't follow it yet: today's behaviour (per-field overrides, a synced `localPath`) is described in [repo-config.md](repo-config.md) and [app.md](app.md#export-and-import). Once the code catches up, this doc replaces those parts.

Related plans: [sync.md](sync.md) (what carries over between machines) and [forum-repos.md](forum-repos.md) (Forum stores as a repo type).

## Why repos

simplkode manages many agents across many projects, so it needs to know which projects you actively work on. It has one concept for that: the **repo**. A repo is a project; there's no separate project layer. Someone with 30 side projects adds 30 repos, and someone at a company with 30 microservices does the same. Both group them with tags (by venture, by team, and so on).

simplkode, not GitHub, is the source of truth for which repos you work on. Most GitHub accounts are full of old repos, while the list in simplkode is the ones you actually care about. That list is what agents use to pick repos, what the git dashboard checks for uncommitted or unpushed work, and what a new machine clones.

## The parts of a repo

| Part         | What it is                                         | Synced                              | Mutable |
| ------------ | -------------------------------------------------- | ----------------------------------- | ------- |
| **Slug**     | The repo's ID, such as `simplkode`.                | Yes                                 | No      |
| **Address**  | Where to get it, such as GitHub `mp-lb/simplkode`. | Yes                                 | Yes     |
| **Metadata** | Emoji, description, tags, setup command.           | Yes, unless it's in the repo's file | Yes     |
| **Path**     | Where it is on this machine.                       | No                                  | Yes     |
| **Pin**      | Whether it sorts first.                            | Yes                                 | Yes     |

### Slug: the ID

The slug identifies a repo everywhere: sync matches repos by it, each machine stores paths by it, and the derived path uses it as the folder name. It's set when the repo is added and **never changes**. To get a different slug, remove the repo and add it again; that's rare enough to accept.

### Address: how to get it

The address is a union keyed on type:

- `github`: owner and repo, such as `mp-lb/simplkode`.
- `folder`: a plain folder, with no remote. It only exists on the machines that have it.
- `forum`: a [Forum](forum-repos.md) store, such as `mp-lb/skills` (planned).
- More types (GitLab and others) can join later.

The address is only needed to clone the repo and to render links to it. Unlike the slug it **can change**, because remotes do get renamed and transferred. An address change is a plain field update: it syncs like any other edit, and every machine keeps its path because paths are stored by slug. An existing clone keeps working (GitHub redirects old URLs); later the app could offer to update a clone's `origin` when it doesn't match the address.

The address never goes in the repo's own file: a machine needs it before the repo is cloned.

### Metadata: one source per repo

Metadata has no required fields. Where something needs a name, the slug stands in.

Each repo gets its metadata from **one source**, not field by field:

- **The repo has a `.simplkode/config.yaml`:** all its metadata comes from that file. The app shows it but doesn't edit it in the app's own state. Editing in the app writes to the file.
- **The repo has no file:** the metadata lives in the app and syncs with the repo. This covers repos you can't commit to, such as an open-source project you contribute to.

This replaces per-field overrides, which were hard to reason about. Committing the file is the encouraged path, and it also makes simplkode visible to everyone else who works on the repo.

A per-repo **"Use config.yaml"** switch, for when a company's file exists but you want your own metadata, would keep the rule of one source per repo. Leave it out until someone needs it.

## Finding a repo on disk

Each machine has its own **repos folder** (`reposFolder` in the app's settings, `~/Work` by default). Different machines can use different folders, such as a Mac laptop and a Windows desktop.

A repo's path is worked out in this order:

1. **The stored path**, if this machine has one for the repo.
2. Otherwise **the derived path**: `<repos folder>/<slug>`.

The path is stored when a repo is added or cloned on this machine. It never syncs. Storing it means changing the repos folder doesn't silently break existing repos: their stored paths keep pointing where they actually are.

`folder` repos have no derived path, because a plain folder can be anywhere. They only have a stored path.

### Changing the repos folder

Moving where your code lives is a bad idea, and simplkode doesn't try to make it safe. Even if simplkode fixed every repo's path, chats would still break: each harness (Claude Code and others) keeps its own state tied to the folders it worked in. Plenty of programs break when you move their main folder; simplkode is one of them.

So changing the repos folder only affects repos added or cloned from then on. Existing repos keep their stored paths and go on working where they are. The setting says so when it's changed, and **Repair repo paths** stays available for anyone who moves things by hand anyway.

### Repairing paths

**Repair repo paths** in the command palette resets every stored path to the derived one, then lists the repos that aren't where the rule says they should be. This is the way back from a messy setup (half the repos left behind, paths stored by mistake). It makes the gaps visible instead of letting things half-work, so each one can be cloned, moved or removed. It doesn't touch `folder` repos.

## Repos missing from this machine

Everything syncs, including `folder` repos, because only the slug, address and app-side metadata travel. A new machine therefore always knows every repo that existed, even the ones it can't find. Think of a video project opened on another computer, flagging footage it can't find rather than forgetting about it.

A missing repo isn't a loud warning. It shows where it matters:

- **Adding it to a new agent:** its chip says it isn't on this machine, with **Clone** for repos that can be cloned or **Locate…** for a `folder` repo (which stores the picked path).
- **Git clone** in the command palette lists every missing repo that can be cloned.
- **Repair repo paths** lists the ones that don't match the rule.
- **An open chat whose repo is missing** (deleted from the list, or not on this machine) shows a banner saying so, instead of quietly dropping the repo's chip as it does today. The chat itself keeps working: its harness only fails when it actually touches the missing folder, which is the graceful failure wanted here.

## What syncs

Per repo, the slug, address, pin and app-side metadata (for repos without a `config.yaml`) sync; the stored path stays on this machine. An export from one machine never carries paths, so it can't push one machine's layout onto another. The rest of what syncs, and the rule for what doesn't, is in [sync.md](sync.md).

## Moving from today's model

- Today's stored `localPath` becomes the stored path; repos whose `localPath` equals the derived path don't need one.
- `type` and `remote` become the address.
- Per-field overrides go. For each repo with a `config.yaml`, app values that differ from the file are dropped (or written to the file first, with **Write config.yaml**). Repos without a file keep their app metadata.
- The export format drops `localPath` and `overrides`, and gets a new `version`.
- `RepoId` stays as an internal key for now if sessions or other records reference it. The slug is still the identity for sync and paths.
