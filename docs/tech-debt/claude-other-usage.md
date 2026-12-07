# Claude's `otherUsage` is sometimes the whole process ledger

`TurnTokenUsage.otherUsage` is meant to hold a turn's tokens beyond the main agent (native subagents and compaction). The Claude adapter works it out as the growth of the SDK's process-wide `modelUsage` ledger over the turn, minus the main agent's usage (`normalizeClaudeTurnTokenUsage` in `packages/provider-claude/src/server/ClaudeTurnTokenUsage.ts`).

On some turns the baseline is missing, so the "growth" is the CLI process's whole lifetime ledger. In real data, one chat's turns 37, 43 and 45 report `otherUsage.inputTokens` of 734M, 740M and 744M: the running total, not the turn's share. The other turns report 0.

Effect: the [token usage ledger](../internals/sessions-interface.md#token-usage) leaves `otherUsage` out, so native subagents' and compaction's tokens aren't counted (an undercount, rather than a hundredfold overcount).

Fix: find where the ledger baseline is lost (likely a new CLI process, or a turn whose previous result had no `modelUsage`) and report `otherUsage` only when the delta has a real baseline. Then count it in `apps/server/src/sessions/usage/toUsageTurn.ts`.
