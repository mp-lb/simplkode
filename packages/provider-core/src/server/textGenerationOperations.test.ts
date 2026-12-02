import { assert, it } from "@effect/vitest";
import {
  ProviderInstanceId,
  TextGenerationError,
} from "@mp-lb/simplcode-contracts";
import * as Effect from "effect/Effect";

import { decodeJsonReply, fromRunner } from "./textGenerationOperations.ts";

// regression: #23726 a reply that echoes the schema key replaced the seed title with "title"
it.effect("fails a thread title reply that is only the schema key", () =>
  Effect.gen(function* () {
    const textGeneration = fromRunner("Stub", (request) =>
      decodeJsonReply(
        request,
        "Stub",
        '{"title":"title","needsRefinement":false}',
      ),
    );

    const outcome = yield* textGeneration
      .generateThreadTitle({
        cwd: process.cwd(),
        message: "$implement Issue #140",
        modelSelection: {
          instanceId: ProviderInstanceId.make("pi"),
          model: "anthropic/claude-haiku-4-5",
        },
      })
      .pipe(
        Effect.match({
          onFailure: (error) => error,
          onSuccess: (result) => result,
        }),
      );

    assert.instanceOf(outcome, TextGenerationError);
    assert.strictEqual(outcome.operation, "generateThreadTitle");
  }),
);

it.effect(
  "passes a JSON question's schema to the runner and returns its answer",
  () =>
    Effect.gen(function* () {
      const jsonSchema = {
        type: "object",
        properties: { ready: { type: "boolean" } },
      };
      let seen: Record<string, unknown> | undefined;
      const textGeneration = fromRunner("Stub", (request) => {
        seen = request.jsonSchema;
        return decodeJsonReply(request, "Stub", '```json\n{"ready":true}\n```');
      });

      const answer = yield* textGeneration.generateJson({
        cwd: process.cwd(),
        prompt: 'Reply with {"ready": true}.',
        jsonSchema,
        modelSelection: {
          instanceId: ProviderInstanceId.make("pi"),
          model: "anthropic/claude-haiku-4-5",
        },
      });

      assert.deepStrictEqual(answer, { ready: true });
      assert.strictEqual(seen, jsonSchema);
    }),
);
