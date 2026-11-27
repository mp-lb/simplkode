// Stub for T3 Code's apps/server/src/terminal/Manager.ts.
// Simplcode doesn't port the integrated terminal, so a thread has no
// terminals to close. Grow this only as ported code needs more of the
// upstream interface.
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";

export class TerminalManager extends Context.Service<
  TerminalManager,
  {
    readonly close: (input: {
      readonly threadId: string;
      readonly deleteHistory?: boolean;
    }) => Effect.Effect<void>;
  }
>()("t3/terminal/Manager/TerminalManager") {}

export const layer = Layer.succeed(TerminalManager, { close: () => Effect.void });
