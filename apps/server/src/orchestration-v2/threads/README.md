# Threads

- Launching threads (`ThreadLaunchService`) and the thread operations behind the sessions interface (`ThreadManagementService`: send, wait, interrupt, read).
- Accepting messages and their attachments (`ThreadMessageIntake`, `AttachmentClaims`).
- Thread commands (`threadCommands.ts`: create, archive, metadata, runtime mode, model and provider, session detach, delete; `threadStop.ts`: `thread.stop`) and their helpers (`threadCommandHelpers.ts`, `ThreadDeletion`).
- Titles (`ThreadTitleRegenerationService`, `placeholderThreadTitle`) and who is watching a thread (`ThreadViewers`).
