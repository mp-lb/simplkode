// The hosted preparation service: a Cloudflare Worker, so a call never waits
// on a cold start. ArcNet bundles this entry and gives it OPENROUTER_API_KEY
// as a secret (the `preparation` service in .arcnet/arcnet.yaml).
import { preparationHandler } from "./preparationHandler.ts";

/** @public Workers find their handler on the default export. */
// eslint-disable-next-line import/no-default-export
export default {
  fetch: (request: Request, env: { readonly OPENROUTER_API_KEY?: string }) =>
    preparationHandler(env.OPENROUTER_API_KEY)(request),
};
