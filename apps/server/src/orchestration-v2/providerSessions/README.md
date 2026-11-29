# Provider sessions

The engine's side of a provider:

- looking up adapters (`ProviderAdapterRegistry`);
- opening, resuming and releasing provider sessions (`ProviderSessionManager`, `ProviderSessionTransitionPolicy`);
- the runtime policy a turn runs under (`RuntimePolicy`);
- which provider thread a run continues (`providerThreadSelection.ts`);
- switching provider or model (`ProviderSwitchService`, `modelSwitch`);
- handing context over to a new provider session (`ContextHandoffService`, `ContextHandoffDelivery`, `contextBoundary`);
- continuing after background work wakes a session (`ProviderContinuationService`).

`ProviderSessionManager.ts` is the service: `open`, `release` and the rest. Its parts:

- `sessionManagerContext.ts`: the services, the live sessions (`liveSessions.ts`), their locks and idle timing;
- `sessionMcpCredentials.ts`: each thread's credential for the tool server;
- `sessionThreadAttachments.ts`: which threads a session serves and which provider threads it has loaded;
- `sessionSubscribers.ts`: subscribers to a session's events;
- `sessionRuntime.ts`: wrapping an adapter's runtime so the manager sees its activity;
- `sessionEventPump.ts`: pumping provider events into the engine;
- `sessionRelease.ts` and `sessionReleaseRecords.ts`: releasing idle sessions and recording what a released session leaves behind;
- `sessionManagerErrors.ts`.
