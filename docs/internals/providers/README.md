# Providers

One doc per provider adapter: how each harness runs, signs in, maps access levels, handles approvals, folders, attachments, subagents and plan mode, and its quirks. The decisions they follow are in [sessions-interface.md](../sessions-interface.md#decisions).

| Provider    | Doc                              | Status                                      |
| ----------- | -------------------------------- | ------------------------------------------- |
| Claude      | [claude.md](claude.md)           | Priority. Verified end to end in Simplcode. |
| OpenCode    | [opencode.md](opencode.md)       | Ported; not yet run for real.               |
| Antigravity | [antigravity.md](antigravity.md) | Ported; not yet run for real.               |

Codex is being dropped, so it has no doc.

Keep each doc current when its adapter changes, and record a new quirk when you work around one.
