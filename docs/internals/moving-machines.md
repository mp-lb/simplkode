# Moving to a new machine

Settings sync does not transfer chat history. For a fresh machine, start with [local ZIP snapshots](cli.md#local-zip-snapshots). The CLI can relocate chat paths and includes linked Codex transcripts. The manual method below also covers Claude's separate files.

## Repos

Export the repo list on the old machine and import it on the new one, from the repos dialog or with the [`simplkode` CLI](cli.md) (MAP Lab keeps a copy in Forum with the `simplkode-data-sync` skill). Then **Git clone** in the command palette clones the repos missing from this machine. See [Export and import](app.md#export-and-import).

## Manual chat transfer

The export doesn't cover chats. Chats are big (the engine's database plus one folder per chat), and each harness keeps its own records beside them, so they move by copying:

1. Quit simplkode on the new machine, so nothing holds the database.
2. Copy the old data folder (`~/Documents/simplkode`) in place of the new one, keeping the new one as a backup until the result checks out. Both must be on the same database migrations (`effect_sql_migrations`).
3. Copy each harness's records for those chats, without overwriting anything. For Claude that's the `~/.claude/projects/` folders named after the chats' working folders (`…-Documents-simplkode-chats-claude-<id>-work`), which it needs to resume a chat, and `~/.claude/file-history/`, which undo needs.
4. Fix repos renamed since: chats link repos by internal id (`app_session_labels.repos`), so rename the repo in the old database, keeping its id, rather than adding it again. A chat whose repo is gone just loses its chip.
5. Start simplkode, check the chats are there, then bring the repo list in line (`simplkode repos import`).

Each chat works in its own folder inside the data folder, by absolute path, so this only works as is when the home folder is the same path on both machines. A different home (such as macOS's `/Users/…`) would also need those paths rewriting in the database and in the harnesses' records.
