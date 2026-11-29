import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as OpenCodeRuntime from "../../OpenCodeRuntime.ts";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import { getModelSelectionStringOptionValue } from "@mp-lb/simplcode-shared/model";
import {
  buildRuntimeInstructions,
} from "@mp-lb/simplcode-provider-core/server/runtimeInstructions";
import { makeProviderFailure } from "@mp-lb/simplcode-provider-core/server/failure";
import {
  providerMessageTextWithAttachmentPaths,
} from "@mp-lb/simplcode-provider-core/server/attachmentPrompt";
import type { ActiveOpenCodeTurn, OpenCodeThreadState } from "../sessionState.ts";
import { protocolError } from "../errors.ts";
import type { OpenCodeSessionInput } from "../adapterContext.ts";
import type { OpenCodeSessionConnection } from "./connection.ts";
import type { OpenCodeSessionState } from "./state.ts";
import type { OpenCodeSessionEvents } from "./events.ts";
import type { OpenCodeSessionTurns } from "./turns.ts";

/** Starting a turn: its prompt parts, options and submission. */
export const makeOpenCodeSessionStartTurn = (
  ctx: OpenCodeSessionInput
    & OpenCodeSessionConnection
    & OpenCodeSessionState
    & OpenCodeSessionEvents
    & OpenCodeSessionTurns,
) => {
  const {
    client,
    commandControllers,
    commandReceipts,
    finalizeTurn,
    host,
    orchestrationSystemPrompt,
    scope,
    sdkCall,
    turnIsLive,
    variantCache,
  } = ctx;
  const resolvePromptParts = Effect.fnUntraced(function* (
    turnInput: ProviderAdapter.ProviderAdapterTurnInput,
  ) {
    if (turnInput.resume) return [];
    const text = (yield* providerMessageTextWithAttachmentPaths({
      text: turnInput.message.text,
      attachments: turnInput.message.attachments,
      resolveAttachmentPath: host.resolveAttachmentPath,
      resolveExtractedTextPath: host.resolveExtractedTextPath,
    })).trim();
    const files = OpenCodeRuntime.toOpenCodeFileParts({
      attachments: turnInput.message.attachments,
      resolveAttachmentPath: host.resolveAttachmentPath,
    });
    if (text.length === 0 && files.length === 0) {
      throw protocolError("OpenCode turns require text or at least one valid attachment");
    }
    return [...(text.length === 0 ? [] : [{ type: "text" as const, text }]), ...files];
  });

  // OpenCode runs each step with the agent and system prompt of the latest
  // user message, so every prompt in a turn, steers included, repeats them.
  const turnPromptOptions = (turn: ActiveOpenCodeTurn) => {
    const agent = getModelSelectionStringOptionValue(turn.modelSelection, "agent");
    const variant = OpenCodeRuntime.openCodeVariant(turn.modelSelection);
    return {
      ...(agent === undefined ? {} : { agent }),
      ...(variant === undefined ? {} : { variant }),
      system: [
        orchestrationSystemPrompt,
        buildRuntimeInstructions({
          harness: "OpenCode",
          model: turn.modelSelection.model,
          runtimePolicy: turn.runtimePolicy,
        }),
      ]
        .filter(Boolean)
        .join("\n\n"),
    };
  };

  // Native commands await generation; user-message receipts admit their background requests.
  const submitPrompt = Effect.fn("OpenCode.submitPrompt")(function* (
    state: OpenCodeThreadState,
    turn: ActiveOpenCodeTurn,
    inputPayload: Parameters<typeof client.session.promptAsync>[0] & {
      messageID: string;
      sessionID: string;
    },
    abortController: AbortController,
    messageText: string,
  ) {
    const sendIfLive =
      <A>(send: (signal: AbortSignal) => Promise<A>) =>
      async (signal: AbortSignal) => {
        const requestSignal = AbortSignal.any([signal, abortController.signal]);
        if (requestSignal.aborted || !turnIsLive(state, turn)) return;
        if (turn.unsentRootPromptId === inputPayload.messageID) {
          turn.unsentRootPromptId = null;
        }
        return send(requestSignal);
      };
    const { variant, ...payloadWithoutVariant } = inputPayload;
    const selectedVariant = yield* OpenCodeRuntime.resolveOpenCodeVariant(
      client,
      inputPayload.model,
      variant,
      abortController.signal,
      variantCache,
    );
    const payload = {
      ...payloadWithoutVariant,
      ...(selectedVariant === undefined ? {} : { variant: selectedVariant }),
    };
    const match = messageText.trim().match(/^\/(\S+)(?:\s+([\s\S]*))?$/);
    const command = match
      ? (yield* OpenCodeRuntime.loadOpenCodeCommands(client, abortController.signal).pipe(
          Effect.timeout("10 seconds"),
          Effect.orElseSucceed(() => []),
        )).find((entry) => entry.name === match[1])
      : undefined;
    if (!command) {
      return yield* sdkCall(
        "session.promptAsync",
        payload,
        sendIfLive((signal) => client.session.promptAsync(payload, { signal })),
      ).pipe(Effect.asVoid);
    }
    const receipt = Deferred.makeUnsafe<void>();
    commandReceipts.set(payload.messageID, receipt);
    const controllers =
      commandControllers.get(payload.sessionID) ?? new Set<AbortController>();
    controllers.add(abortController);
    commandControllers.set(payload.sessionID, controllers);
    const generation = turn.admissionGeneration;
    const commandPayload = {
      sessionID: payload.sessionID,
      messageID: payload.messageID,
      command: command.name,
      arguments: match?.[2] ?? "",
      ...(payload.model
        ? { model: `${payload.model.providerID}/${payload.model.modelID}` }
        : {}),
      ...(payload.agent ? { agent: payload.agent } : {}),
      ...(payload.variant ? { variant: payload.variant } : {}),
      parts: payload.parts?.filter((part) => part.type === "file") ?? [],
    };
    const request = yield* sdkCall(
      "session.command",
      commandPayload,
      sendIfLive((signal) => client.session.command(commandPayload, { signal })),
    ).pipe(
      Effect.asVoid,
      // OpenCode answers only when generation ends; once admitted, the event stream owns the outcome.
      Effect.tapError((cause) =>
        Deferred.isDoneUnsafe(receipt) ||
        abortController.signal.aborted ||
        turn.finalized ||
        turn.admissionGeneration !== generation
          ? Effect.void
          : finalizeTurn(state, turn, "failed", {
              failure: makeProviderFailure({ cause, class: "provider_error" }),
            }),
      ),
      Effect.ensuring(
        Effect.sync(() => {
          commandReceipts.delete(payload.messageID);
          controllers.delete(abortController);
          if (controllers.size === 0) commandControllers.delete(payload.sessionID);
        }),
      ),
      Effect.forkIn(scope),
    );
    yield* Effect.raceFirst(Fiber.join(request), Deferred.await(receipt)).pipe(
      Effect.timeout("10 seconds"),
      Effect.catchTags({
        TimeoutError: (cause) => {
          const error = new OpenCodeRuntime.OpenCodeRuntimeError({
            operation: "session.command",
            detail: "OpenCode command admission did not complete within 10 seconds.",
            cause,
          });
          abortController.abort();
          return finalizeTurn(state, turn, "failed", {
            failure: makeProviderFailure({ cause: error, class: "provider_error" }),
          }).pipe(Effect.andThen(Effect.fail(error)));
        },
      }),
    );
  });
  return { resolvePromptParts, turnPromptOptions, submitPrompt };
};

export type OpenCodeSessionStartTurn = ReturnType<typeof makeOpenCodeSessionStartTurn>;
