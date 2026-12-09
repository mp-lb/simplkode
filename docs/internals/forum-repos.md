# Forum repos

A repo type for Forum stores, so Markdown that lives in Forum is managed like code: listed with your repos, cloned on a new machine, attached to agents and kept in sync.

> **Status: idea.** Nothing here is built yet. It builds on the repo model in [repos.md](repos.md).

## Why

Forum is MAP Lab's document system: version control for Markdown, without Git's branches and commits. A store just has versions per file, like most document editors. Many projects keep their docs, skills or plans in a store, and agents work on them as often as on code.

Making Forum a repo type puts stores in the same list as code repos, and introduces Forum to simplkode users who've never heard of it, which makes it an upsell.

## The type

- **Address:** `forum` with a workspace and store, such as `mp-lb/skills`. Like any address it syncs and can be edited (see [repos.md](repos.md#address-how-to-get-it)).
- **Path:** the same rules as any repo: a stored path, or `<repos folder>/<slug>`.
- **Clone:** `fm clone <workspace>/<store> <path>`, through the type's `clone` on `RepoTypeDriver`, as GitHub uses `git clone`. **Git clone** in the command palette becomes plain **Clone**, covering every type that can clone.
- **Recognize:** a folder that's a Forum checkout gives its store, so adding the folder fills in the address.
- **Auth:** `fm` keeps its own sign-in (`fm auth login`). Like private GitHub repos needing Git credentials, a store that `fm` can't reach fails with `fm`'s message and a hint to sign in.

The driver runs `fm` through `packages/system`'s `runProgram`, as `packages/git` runs `git`. If `fm` isn't installed, Forum repos still list and sync between machines, but clone and sync say `fm` is needed. The integration center can offer to install it.

## Sync, not pull and push

Forum has no commits, so there's nothing to commit and the two-step pull/push doesn't fit. A Forum repo has one action: **Sync** (`fm sync`), which sends local changes and fetches remote ones in one go.

In the git dialog ([app.md](app.md), the repos list with traffic lights), a Forum repo is a row like any other:

- **Green:** in step (`fm status` shows nothing to send or fetch).
- **Amber:** local or remote changes waiting. The action is **Sync**.
- **Red:** a conflict.

There's no **Commit** for Forum rows, and **Sync all** includes them. So the "nothing left unsynced before a trip" check covers documents as well as code.

## Conflicts: hand them to an agent

simplkode doesn't build conflict resolution, for Git or for Forum. Most conflicts are obvious to anyone who understands the content but still too fuzzy for code to fix: both sides added an import, or both edited different parts of the same document. Forum compares whole documents rather than lines, so its conflicts are often just that, edits to different sections. Agents resolve these easily.

So a conflict gives you an agent instead of a merge tool:

- **Resolve with an agent:** starts a new chat with the repo attached and a prompt describing the conflict: which files, both versions, and what to do (keep compatible changes from both sides, ask when the intents really clash, sync again and check). For Forum this follows the `forum-conflict-resolution` skill.
- **Copy prompt:** the same prompt on the clipboard, for running it in another tool.

simplkode is an agent orchestrator, so starting the chat itself is the natural default. The same pattern works for Git: a sync that can't fast-forward or a rebase that stops could offer the same button.

## Open questions

- **Folder layout.** A Forum checkout keeps its sync settings in `.forum/`. Does a Forum repo also get `.simplkode/config.yaml`, which would then sync into the store? Probably yes: it's just another file.
- **Mixed repos.** A Git repo can also sync some folders to Forum (`fm config sync add`). That stays the repo's own business: the repo's type is Git, and its Forum sync is something agents do when its `AGENTS.md` says so.
- **Watching.** `fm sync --watch` keeps a checkout in sync continuously. That could be a per-repo option later, but sync on demand comes first, like Git.
