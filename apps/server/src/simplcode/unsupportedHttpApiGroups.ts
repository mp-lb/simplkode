// Simplcode's own module (not ported from T3 Code). T3's HTTP API contract
// includes route groups Simplcode's clients don't use; the API builder
// still needs a handler for every endpoint, so these answer each with a
// SimplcodeUnsupportedError defect.
import {
  EnvironmentHttpApi,
  EnvironmentVoiceBodyLimit,
} from "@mp-lb/simplcode-contracts";
import { SimplcodeUnsupportedError } from "@mp-lb/simplcode-shared/simplcodeUnsupported";
import * as Effect from "effect/Effect";
import * as HttpApiBuilder from "effect/http-api/HttpApiBuilder";
import * as Layer from "effect/Layer";

type UnsupportedGroup =
  | "orchestration"
  | "projects"
  | "mcpOAuth"
  | "pullRequests"
  | "voice"
  | "connect"
  | "peerLink"
  | "webhooks";

const unsupportedGroup = (name: UnsupportedGroup) =>
  HttpApiBuilder.group(EnvironmentHttpApi, name, (handlers) => {
    const group = EnvironmentHttpApi.groups[name] as unknown as {
      readonly endpoints: Record<string, unknown>;
    };

    let built: any = handlers;

    for (const endpoint of Object.keys(group.endpoints))
      built = built.handle(endpoint, () =>
        Effect.die(new SimplcodeUnsupportedError(`HTTP ${name}.${endpoint}`)),
      );

    return built;
  });

/** The voice routes' body limit; nothing reaches a handler, so it passes through. */
const voiceBodyLimit = Layer.succeed(
  EnvironmentVoiceBodyLimit,
  (effect) => effect,
);

/** Handler groups for every route group Simplcode leaves out. */
export const layer = Layer.mergeAll(
  unsupportedGroup("orchestration"),
  unsupportedGroup("projects"),
  unsupportedGroup("mcpOAuth"),
  unsupportedGroup("pullRequests"),
  unsupportedGroup("voice").pipe(Layer.provideMerge(voiceBodyLimit)),
  unsupportedGroup("connect"),
  unsupportedGroup("peerLink"),
  unsupportedGroup("webhooks"),
);
