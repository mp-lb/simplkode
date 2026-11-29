# Checkpoints

Checkpoint records mark where a rewind can go. `CheckpointService` creates scopes, `CheckpointCaptureService` records a checkpoint when a run ends, and `CheckpointRollbackService` rewinds the conversation (files are restored by the harness, never by the engine).
