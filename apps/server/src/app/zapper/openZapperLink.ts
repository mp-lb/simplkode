import { ZapperError } from "@mp-lb/simplcode-app";
import { openUrl } from "@mp-lb/simplcode-system";
import { LinksCommand, Zapper } from "@mp-lb/zapper-sdk";
import * as Effect from "effect/Effect";

/** Validates `url` against `folder`'s Zapper links and opens it in the browser. */
export const openZapperLink = (input: {
  readonly folder: string;
  readonly url: string;
}): Effect.Effect<void, ZapperError> =>
  Effect.gen(function* () {
    const href = yield* Effect.tryPromise({
      try: async () => {
        const zapper = new Zapper();
        await zapper.loadConfig(input.folder, {
          __command: "links",
          __skipSystemRegistryTouch: true,
        });
        const result = await new LinksCommand().execute({
          zapper,
          options: {},
        });
        if (
          result.kind !== "links.list" ||
          !result.links.some((link) => link.url === input.url)
        ) {
          throw new ZapperError({
            reason: "invalid",
            message: "Zapper link is unavailable.",
          });
        }
        const parsed = new URL(input.url);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          throw new ZapperError({
            reason: "invalid",
            message: "Unsupported Zapper link.",
          });
        }
        return parsed.href;
      },
      catch: (cause) =>
        cause instanceof ZapperError
          ? cause
          : new ZapperError({
              reason: "failed",
              message:
                cause instanceof Error
                  ? cause.message
                  : "Could not open Zapper link.",
            }),
    });

    yield* openUrl(href).pipe(
      Effect.mapError(
        (cause) =>
          new ZapperError({
            reason: "failed",
            message: cause.message,
          }),
      ),
    );
  });
