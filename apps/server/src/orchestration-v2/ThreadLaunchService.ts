// Modified from T3 Code: Simplcode launches every thread into a plain folder that
// already exists (its session's scratch folder), so a launch creates the thread
// and its first run in one command, with no workspace preparation.
import {
  CommandId,
  type ChatAttachment,
  type MessageId,
  type ModelSelection,
  type OrchestrationMessageContext,
  type OrchestrationV2Actor,
  type OrchestrationV2CreationSource,
  type OrchestrationV2ThreadProjection,
  type ProviderInteractionMode,
  type RuntimeMode,
  ThreadId,
} from "@mp-lb/simplcode-contracts";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";

import * as ThreadManagement from "./ThreadManagementService.ts";

export interface ThreadLaunchInitialMessage {
  readonly messageId: MessageId;
  readonly text: string;
  readonly attachments: ReadonlyArray<ChatAttachment>;
  readonly context?: OrchestrationMessageContext | undefined;
  /** Ask the first run for a result as data matching this JSON Schema. */
  readonly outputSchema?: Readonly<Record<string, Schema.Json>> | undefined;
}

export interface ThreadLaunchInput {
  readonly commandId: CommandId;
  readonly threadId: ThreadId;
  readonly title: string;
  readonly generateTitle?: boolean;
  /** The caller chose `title`, so a first message keeps it. */
  readonly titleRenamed?: boolean;
  readonly modelSelection: ModelSelection;
  readonly runtimeMode: RuntimeMode;
  readonly interactionMode: ProviderInteractionMode;
  /** The folder the thread's agent works in. It must already exist. */
  readonly folder: string;
  readonly initialMessage?: ThreadLaunchInitialMessage;
  readonly createdBy: OrchestrationV2Actor;
  readonly creationSource: OrchestrationV2CreationSource;
}

export interface ThreadLaunchResult {
  readonly threadId: ThreadId;
  readonly projection: OrchestrationV2ThreadProjection;
}

export class ThreadLaunchError extends Schema.TaggedError<ThreadLaunchError>()(
  "ThreadLaunchError",
  {
    operation: Schema.Literal("create-thread"),
    commandId: CommandId,
    threadId: ThreadId,
    cause: Schema.Defect(),
  },
) {
  override get message(): string {
    return `Thread launch ${this.commandId} failed during ${this.operation}.`;
  }
}

export class ThreadLaunchService extends Context.Service<
  ThreadLaunchService,
  {
    readonly launch: (
      input: ThreadLaunchInput,
    ) => Effect.Effect<
      ThreadLaunchResult,
      ThreadLaunchError | ThreadManagement.ThreadManagementProviderInstanceDisabledError
    >;
  }
>()("t3/orchestration-v2/ThreadLaunchService") {}

const make = Effect.gen(function* () {
  const threads = yield* ThreadManagement.ThreadManagementService;

  const mapError =
    (input: ThreadLaunchInput, operation: ThreadLaunchError["operation"]) => (cause: unknown) =>
      new ThreadLaunchError({
        operation,
        commandId: input.commandId,
        threadId: input.threadId,
        cause,
      });

  const launch: ThreadLaunchService["Service"]["launch"] = Effect.fn("ThreadLaunchService.launch")(
    function* (input) {
      yield* threads.assertProviderInstanceEnabled({
        commandId: input.commandId,
        instanceId: input.modelSelection.instanceId,
      });
      const initialMessage = input.initialMessage;
      // The thread and its first run commit together, so no client sees it idle first.
      yield* threads
        .dispatch({
          type: "thread.create",
          commandId: input.commandId,
          threadId: input.threadId,
          title: input.title,
          ...(input.titleRenamed === true ? { titleRenamed: true } : {}),
          modelSelection: input.modelSelection,
          runtimeMode: input.runtimeMode,
          interactionMode: input.interactionMode,
          branch: null,
          worktreePath: input.folder,
          createdBy: input.createdBy,
          creationSource: input.creationSource,
          ...(initialMessage === undefined
            ? {}
            : {
                initialMessage: {
                  messageId: initialMessage.messageId,
                  text: initialMessage.text,
                  attachments: initialMessage.attachments,
                  ...(initialMessage.context ? { context: initialMessage.context } : {}),
                  ...(initialMessage.outputSchema === undefined
                    ? {}
                    : { outputSchema: initialMessage.outputSchema }),
                  ...(input.generateTitle === true ? { titleSeed: input.title } : {}),
                },
              }),
        })
        .pipe(Effect.mapError(mapError(input, "create-thread")));
      const projection = yield* threads
        .getThreadProjection(input.threadId)
        .pipe(Effect.mapError(mapError(input, "create-thread")));
      return { threadId: input.threadId, projection };
    },
    // A caller that goes away must not stop the launch between its writes.
    Effect.uninterruptible,
  );

  return ThreadLaunchService.of({ launch });
});

export const layer = Layer.effect(ThreadLaunchService, make);
