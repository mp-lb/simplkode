# Runs and turns

A run is one turn of work on a thread. This folder starts provider turns (`ProviderTurnStartService`), executes them by routing the provider's events into the run (`RunExecutionService`, `ProviderEventIngestor`, `assistantStreaming`, `toolOutputImageBytes`), controls them while they run (`ProviderTurnControlService`: steering and interrupting), finalises them (`RunFinalizationService`, `RunMetrics`) and orders the queue (`QueuedRunOrder`). `runOutput` checks structured output and `runInterruptResult` builds the interrupt marker.
