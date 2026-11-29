# Threads

- Launching threads (`ThreadLaunchService`) and the thread service the sessions interface and the tool server go through (`ThreadManagementService`: the dispatch chokepoint that checks provider enablement, reads, and stopping delegated tasks).
- Accepting messages and their attachments (`ThreadMessageIntake`, `AttachmentClaims`).
- Thread commands (`threadCommands.ts`: create, archive, metadata, runtime mode, model and provider, session detach, delete; `threadStop.ts`: `thread.stop`) and their helpers (`threadCommandHelpers.ts`, `ThreadDeletion`).
- Titles (`ThreadTitleRegenerationService`, `placeholderThreadTitle`) and who is watching a thread (`ThreadViewers`).
