# Storage

Where the engine's state lives: the event store and the sink that appends events and updates projections (`EventStore`, `EventSink`, `ProviderCommitBatch`), command receipts (`CommandReceiptStore`), turn item positions (`TurnItemPositionStore`), projection maintenance and purging deleted threads (`ProjectionMaintenance`, `ResourceCleanupService`), and the projections themselves (`projections/`).
