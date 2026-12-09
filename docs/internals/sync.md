# Sync

What carries over from one machine to another, and what stays put.

> **Status: planned.** Today only the repo list exports (see [app.md](app.md#export-and-import)), and it still carries each repo's path. This doc is the target.

## One file, two ways to move it

Everything that carries over is one file: the export (`DataExport`, `{ "version": …, "repos": [...] }`), growing sections beside `repos` as more data joins. Until account sync exists, the file is the sync: export it on one machine and import it on another, by hand or through the `simplkode` CLI (MAP Lab keeps a copy in Forum with the `simplkode-data-sync` skill).

Account sync, when it comes, reads and writes that same file to your MAP Lab account all at once. It's opt-in and never pushed in your face: simplkode works without an account. There's no second format and no per-field sync protocol; it's the export, stored somewhere else.

## Machine-only or synced

**Everything syncs, unless it's tied to this machine.** Something is machine-only when it:

- **is a place on this machine:** a path or folder, which means nothing on another OS or disk layout;
- **is a secret for this device:** keys or tokens that identify this machine, which must never be copied;
- **is window state:** sizes and collapsed sections, which depend on the screen rather than on you.

Everything else is a preference about how you work, and you'd expect it on every machine.

| Data                                         | Where   | Why                      |
| -------------------------------------------- | ------- | ------------------------ |
| Repo list: slug, address, metadata, pin      | Synced  | See [repos.md](repos.md) |
| Organizer instructions                       | Synced  | A preference             |
| Integrations on or off                       | Synced  | A preference             |
| Repos folder (`reposFolder`)                 | Machine | A place                  |
| Worktrees folder (`worktreesFolder`)         | Machine | A place                  |
| Each repo's stored path                      | Machine | A place                  |
| Remote control pairing and tokens            | Machine | A secret for this device |
| Sidebar width, collapsed sections, feed view | Machine | Window state             |

New settings follow the rule: a setting is synced unless it fits one of the three machine-only kinds. The settings schema should mark which side each field is on, so the export takes the synced ones and nothing else.

## Next steps

1. **Split the settings.** Divide `AppSettings` (`packages/app`) into synced and machine-only parts, so the split lives in the schema rather than in the export code.
2. **Export settings.** Add a `settings` section to the export, holding the synced part, and import it the same way as repos (dry run, then apply).
3. **Drop paths from the repo export,** as [repos.md](repos.md) describes, and bump the export's `version`.
4. **Account sync,** later: the same file, stored in the MAP Lab account.
