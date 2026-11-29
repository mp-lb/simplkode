# Checkpoints

Checkpoint records mark where a rewind can go. `CheckpointService` creates scopes, `CheckpointCaptureService` records a checkpoint when a run ends, `checkpointCommands.ts` handles `checkpoint.rollback`, and `CheckpointRollbackService` rewinds the conversation. Files are restored by the harness, never by the engine.
