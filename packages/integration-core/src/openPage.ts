import { openUrl } from "@mp-lb/simplkode-system";
import * as Effect from "effect/Effect";
import type { IntegrationContext } from "./IntegrationContext.ts";

/** Opens a page in the user's browser, or, failing that, shows it to open themselves. */
export const openPage = (
  context: Pick<IntegrationContext, "report">,
  url: string,
) =>
  openUrl(url).pipe(
    Effect.as(true),
    Effect.catch((error) =>
      Effect.as(Effect.logInfo("Couldn't open a browser", { error }), false),
    ),
    Effect.flatMap((opened) => context.report({ _tag: "url", url, opened })),
  );
