# Effects

Durable side effects. Command handlers queue effects (start a provider turn, interrupt, release a session, generate a title) in the outbox (`EffectOutbox`), and `EffectWorker` runs them after their events commit, retrying across restarts.
