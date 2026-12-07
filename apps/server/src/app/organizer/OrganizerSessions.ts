import type { Provider, Session } from "@mp-lb/simplkode-sessions";
import type * as Effect from "effect/Effect";

/** The sessions interface calls the organizer uses, like any other client. */
export interface OrganizerSessions {
  /** Every top-level session now. */
  readonly list: Effect.Effect<ReadonlyArray<Session>>;
  /** The agents installed on this machine, and the models each offers. */
  readonly providers: Effect.Effect<ReadonlyArray<Provider>>;
  /** A one-off JSON question to the server's text generation model. */
  readonly ask: (
    prompt: string,
    schema: Record<string, unknown>,
  ) => Effect.Effect<unknown, unknown>;
}
