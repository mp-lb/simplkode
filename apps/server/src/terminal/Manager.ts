// Stub for T3 Code's apps/server/src/terminal/Manager.ts.
// Simplcode doesn't port the integrated terminal, so a thread has no
// terminals to close. Grow this only as ported code needs more of the
// upstream interface.
import type { TerminalCwdNotFoundError } from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

/** Repairs a terminal whose working folder vanished; by default the error stands. */
export class TerminalCwdRecovery extends Context.Reference<
  (error: TerminalCwdNotFoundError) => Effect.Effect<void, TerminalCwdNotFoundError>
>("t3/terminal/TerminalCwdRecovery", { defaultValue: () => (error) => Effect.fail(error) }) {}

export class TerminalManager extends Context.Service<
  TerminalManager,
  {
    /** Unported upstream members: calling one throws. */
    readonly [member: string]: any;
    readonly close: (input: {
      readonly threadId: string;
      readonly terminalId?: string;
      readonly deleteHistory?: boolean;
    }) => Effect.Effect<void>;
  }
>()("t3/terminal/Manager/TerminalManager") {}

export const layer = Layer.succeed(TerminalManager, { close: () => Effect.void });
