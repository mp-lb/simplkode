# Recovery

What happens to runs and provider sessions after a crash or restart: `ProviderRuntimeRecoveryService` finds interrupted work at startup, `RestartContinuation` continues runs that were cut off, and `RestartBackgroundNote` tells the agent which background work was lost.
