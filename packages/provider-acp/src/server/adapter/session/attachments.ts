import * as Effect from "effect/Effect";
import * as Ref from "effect/Ref";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import type * as EffectAcpSchema from "@mp-lb/simplkode-effect-acp/compat";
import * as ProviderAdapter from "@mp-lb/simplkode-provider-core/server/ProviderAdapter";
import type { ChatAttachment } from "@mp-lb/simplkode-contracts";
import {
  buildRuntimeInstructions,
} from "@mp-lb/simplkode-provider-core/server/runtimeInstructions";
import {
  orchestrationSystemPrompt,
} from "@mp-lb/simplkode-provider-core/server/orchestrationInstructions";
import {
  isProviderNativeImageAttachment,
  providerMessageTextWithAttachmentPaths,
} from "@mp-lb/simplkode-provider-core/server/attachmentPrompt";
import type { AcpSessionInput } from "../adapterContext.ts";
import type { AcpSessionState } from "./state.ts";
import type { AcpSessionOpen } from "./open.ts";

/** A prompt's parts: its text and attachments. */
export const makeAcpSessionAttachments = (
  ctx: AcpSessionInput & AcpSessionState & AcpSessionOpen,
) => {
  const {
    activeSessionSetup,
    childProcessSpawner,
    compactionMarkers,
    driver,
    fileSystem,
    flavor,
    host,
    mcpSessions,
    promptRuntimeInstructions,
    supportsImagePrompts,
  } = ctx;
  const imageAttachmentBlocks = Effect.fnUntraced(function* (
    attachments: ReadonlyArray<ChatAttachment>,
  ) {
    const blocks: Array<EffectAcpSchema.ContentBlock> = [];
    for (const attachment of attachments.filter(isProviderNativeImageAttachment)) {
      const path = host.resolveAttachmentPath(attachment as ChatAttachment);
      if (path === null) {
        return yield* new ProviderAdapter.ProviderAdapterProtocolError({
          driver,
          detail: `Invalid attachment id '${attachment.id}'`,
        });
      }
      const bytes = yield* fileSystem.readFile(path).pipe(
        Effect.mapError(
          (cause) =>
            new ProviderAdapter.ProviderAdapterProtocolError({
              driver,
              detail: `Failed to read attachment '${attachment.id}'`,
              reason: "attachment_unreadable",
              payload: cause,
            }),
        ),
      );
      blocks.push({
        type: "image",
        data: Buffer.from(bytes).toString("base64"),
        mimeType: attachment.mimeType,
      });
    }
    return blocks;
  });

  const promptAttachmentBlocks = Effect.fnUntraced(function* (
    messageText: string,
    attachments: ReadonlyArray<ChatAttachment>,
  ) {
    // Without image prompts the saved path already in the message text is how the agent
    // reaches the image; a flavor's own builder checks the capabilities it is handed.
    if (!flavor.buildAttachmentPrompt) {
      return supportsImagePrompts ? yield* imageAttachmentBlocks(attachments) : [];
    }
    const setup = yield* Ref.get(activeSessionSetup);
    return yield* flavor
      .buildAttachmentPrompt({
        text: messageText,
        attachments,
        resolveAttachmentPath: host.resolveAttachmentPath,
        promptCapabilities: setup?.initializeResult.agentCapabilities?.promptCapabilities,
      })
      .pipe(
        Effect.mapError(
          (cause) =>
            new ProviderAdapter.ProviderAdapterProtocolError({
              driver,
              detail: "Failed to build ACP attachment prompt",
              payload: cause,
            }),
        ),
      );
  });

  const resolvePromptParts = Effect.fnUntraced(function* (
    turnInput: ProviderAdapter.ProviderAdapterTurnInput,
    sessionId: string,
  ) {
    const userText =
      flavor.rewriteUserText === undefined
        ? turnInput.message.text
        : yield* flavor
            .rewriteUserText(turnInput.message.text, turnInput)
            .pipe(
              Effect.provideService(
                ChildProcessSpawner.ChildProcessSpawner,
                childProcessSpawner,
              ),
            );
    const messageText = yield* providerMessageTextWithAttachmentPaths({
      text: userText,
      attachments: turnInput.message.attachments,
      resolveAttachmentPath: host.resolveAttachmentPath,
      resolveExtractedTextPath: host.resolveExtractedTextPath,
    });
    const isNativeSlashCommand = userText.trimStart().startsWith("/");
    const attachmentBlocks = yield* promptAttachmentBlocks(
      messageText,
      turnInput.message.attachments,
    );
    // Read delivery state after the awaits above, so a compaction that lands
    // while the prompt is prepared still resends the notes in this prompt.
    const compactionMarker = (yield* Ref.get(compactionMarkers)).get(sessionId);
    const mcpSession = yield* mcpSessions.read(turnInput.threadId);
    const setup = yield* Ref.get(activeSessionSetup);
    const hasOrchestrationMcp =
      mcpSession !== undefined &&
      (flavor.acceptsUnadvertisedHttpMcp === true ||
        setup?.initializeResult.agentCapabilities?.mcpCapabilities?.http === true);
    const baseRuntimeInstructions = buildRuntimeInstructions({
      harness: flavor.runtimeHarness ?? driver,
      model: turnInput.modelSelection.model,
      runtimePolicy: turnInput.runtimePolicy,
    });
    const orchestration = orchestrationSystemPrompt(hasOrchestrationMcp);
    const runtimeInstructions =
      orchestration === undefined
        ? baseRuntimeInstructions
        : `${baseRuntimeInstructions}${orchestration}`;
    // The agent keeps its own history, so resend only after compaction or when the text changes.
    const sendRuntimeInstructions =
      !isNativeSlashCommand &&
      (compactionMarker !== undefined ||
        (yield* Ref.get(promptRuntimeInstructions)).get(sessionId) !== runtimeInstructions);
    const promptText = flavor.buildAttachmentPrompt ? messageText.trim() : messageText;
    const prompt: Array<EffectAcpSchema.ContentBlock> =
      promptText.length > 0 ? [{ type: "text", text: promptText }] : [];
    prompt.push(...attachmentBlocks);
    if (prompt.length === 0) {
      return yield* new ProviderAdapter.ProviderAdapterProtocolError({
        driver,
        detail: "ACP turn requires non-empty text or attachments",
      });
    }
    if (sendRuntimeInstructions) {
      prompt.push({ type: "text", text: runtimeInstructions });
    }
    return {
      prompt,
      runtimeInstructions: sendRuntimeInstructions ? runtimeInstructions : undefined,
      compactionMarker,
    };
  });
  return { imageAttachmentBlocks, promptAttachmentBlocks, resolvePromptParts };
};

export type AcpSessionAttachments = ReturnType<typeof makeAcpSessionAttachments>;
