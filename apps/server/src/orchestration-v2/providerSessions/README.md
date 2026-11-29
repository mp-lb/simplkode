# Provider sessions

The engine's side of a provider:

- looking up adapters (`ProviderAdapterRegistry`);
- opening, resuming and releasing provider sessions (`ProviderSessionManager`, `ProviderSessionTransitionPolicy`);
- the runtime policy a turn runs under (`RuntimePolicy`);
- which provider thread a run continues (`providerThreadSelection.ts`);
- switching provider or model (`ProviderSwitchService`, `modelSwitch`);
- handing context over to a new provider session (`ContextHandoffService`, `ContextHandoffDelivery`, `contextBoundary`);
- continuing after background work wakes a session (`ProviderContinuationService`).
