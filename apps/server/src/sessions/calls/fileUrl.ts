import { SessionError } from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import type { SessionsDeps } from "../SessionsDeps.ts";

/** A URL for an image or video on this machine, such as one an agent mentions. */
export const fileUrl = (deps: SessionsDeps, input: { readonly path: string }) =>
  deps.engine.fileUrl(input.path).pipe(
    Effect.map((issued) => issued.relativeUrl),
    Effect.mapError(
      () =>
        new SessionError({
          reason: "not_found",
          message: `No image or video at ${input.path}.`,
        }),
    ),
  );
