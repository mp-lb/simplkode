import * as ProviderProcesses from "@mp-lb/simplcode-provider-core/server/ProviderProcesses";
import * as SpawnWorker from "@mp-lb/simplcode-provider-core/server/SpawnWorker";
import * as HostProcess from "@mp-lb/simplcode-shared/HostProcess";
import * as Cause from "effect/Cause";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import type * as Fiber from "effect/Fiber";
import * as Schedule from "effect/Schedule";
import * as Layer from "effect/Layer";
import * as Path from "effect/Path";
import * as Queue from "effect/Queue";
import * as Stream from "effect/Stream";
import * as ChildProcessSpawner from "effect/process/ChildProcessSpawner";
import * as ProcessRunner from "@mp-lb/simplcode-provider-core/server/processRunner";
import * as ProviderEventLoggers from "@mp-lb/simplcode-provider-core/server/ProviderEventLoggers";
import { field, text } from "./unknownField.ts";
import {
  getSubagentMessages,
  query,
  type SDKUserMessage,
  type SpawnedProcess as ClaudeSpawnedProcess,
  type SpawnOptions as ClaudeSpawnOptions,
} from "@anthropic-ai/claude-agent-sdk";
import { AgentScope } from "@mp-lb/simplcode-shared/AgentScope";
import { providerProcessExitGuidance } from "@mp-lb/simplcode-provider-core/server/failure";
import {
  type ClaudeAgentSdkQueryOpenInput,
  ClaudeAgentSdkQueryRunner,
  type ClaudeAgentSdkQuerySession,
  type ClaudeAgentSdkSubagentLookupInput,
} from "./queryTypes.ts";
import {
  killClaudeDescendant,
  makeClaudeDescendantPoll,
  parseClaudeProcessTable,
  spawnClaudeProcessGroup,
} from "./processTree.ts";
import {
  CLAUDE_BOOT_TIMEOUT,
  CLAUDE_CONVERSATION_NOT_FOUND,
  CLAUDE_DESCENDANT_POLL,
  CLAUDE_MCP_REGISTRATION_TIMEOUT,
  CLAUDE_ROOT_REFUSAL,
  CLAUDE_SCRIPT_EXTENSIONS,
  CLAUDE_STDERR_DRAIN_TIMEOUT,
  CLAUDE_STDERR_TAIL_LENGTH,
} from "./constants.ts";
import {
  type ClaudeAgentSdkProtocolLogEvent,
  loggedClaudeQueryOptions,
  makeClaudeAgentSdkProtocolLogger,
} from "./protocolLog.ts";
import {
  claudeHistoryEndsOnFailedRequest,
  claudeResumeSessionAt,
  decodeClaudeHistoryMessages,
  runClaudeWorker,
} from "./history.ts";
import {
  ClaudeCodeRootRefusalError,
  ClaudeCodeStartupExitError,
  ClaudeConversationNotFoundError,
  ClaudeMcpRegistrationTimeoutError,
  claudeProcessExit,
  queryRunnerError,
} from "./errors.ts";
import {
  claudeQueryMessages,
  closeClaudeQuery,
  decodeClaudeMcpAuthenticateReply,
  sendClaudeControlRequest,
} from "./queryControl.ts";

const CLAUDE_CAN_USE_TOOL_SHADOWED_WARNING = "CLAUDE_SDK_CAN_USE_TOOL_SHADOWED";

// query() warns when canUseTool meets bypassPermissions or bare allowedTools. T3 installs
// canUseTool in every mode on purpose (AskUserQuestion, ask rules), so it is per-session noise.
function withoutClaudeCanUseToolShadowedWarning<A>(run: () => A): A {
  const emitWarning = process.emitWarning;
  process.emitWarning = function (this: NodeJS.Process, ...args: Parameters<typeof emitWarning>) {
    const [, options] = args;
    if (typeof options === "object" && options.code === CLAUDE_CAN_USE_TOOL_SHADOWED_WARNING) {
      return;
    }
    return Reflect.apply(emitWarning, this, args);
  } as typeof emitWarning;
  try {
    return run();
  } finally {
    process.emitWarning = emitWarning;
  }
}

export const layerQueryRunner: Layer.Layer<
  ClaudeAgentSdkQueryRunner,
  never,
  | ChildProcessSpawner.ChildProcessSpawner
  | SecureRandom.SecureRandom
  | Path.Path
  | ProviderEventLoggers.ProviderEventLoggers
> = Layer.effect(
  ClaudeAgentSdkQueryRunner,
  Effect.gen(function* () {
    const random = yield* SecureRandom.SecureRandom;
    const spawner = yield* ChildProcessSpawner.ChildProcessSpawner;
    const path = yield* Path.Path;
    const { native: nativeEventLogger } = yield* ProviderEventLoggers.ProviderEventLoggers;
    const agentScope = yield* AgentScope;
    const providerProcesses = yield* ProviderProcesses.ProviderProcesses;
    const platform = yield* HostProcess.Platform;
    const runFork = Effect.runForkWith(yield* Effect.context<never>());
    const hostEnvironment = yield* HostProcess.Environment;
    const processRunner = yield* ProcessRunner.make();
    const psProcessTable = processRunner
      .run({
        command: "ps",
        args: ["-A", "-o", "pid=,ppid=,pgid=,lstart="],
        env: { LC_ALL: "C", TZ: "UTC0" },
        timeout: "5 seconds",
      })
      .pipe(
        Effect.map((result) => (result.code === 0 ? parseClaudeProcessTable(result.stdout) : [])),
        Effect.orElseSucceed(() => []),
      );
    const readProcessTable = psProcessTable;
    // Without an agent scope, a job that left the CLI's group escapes the group kill and is
    // re-parented once the CLI exits. So the CLI's tree is recorded while it runs, and what is
    // still the same process (pid and start time) is stopped after it exits.
    const descendantPoll = makeClaudeDescendantPoll(readProcessTable);
    // One poll serves every CLI. The first tracked CLI starts it; it stops once none is left.
    let polling: Fiber.Fiber<unknown> | undefined;
    const startPolling = () => {
      polling ??= runFork(
        descendantPoll.poll.pipe(
          Effect.repeat({
            schedule: Schedule.spaced(CLAUDE_DESCENDANT_POLL),
            // Cleared in the same step that ends the poll, so the next tracked CLI starts a new one.
            while: () => {
              if (descendantPoll.hasLive()) return true;
              polling = undefined;
              return false;
            },
          }),
        ),
      );
    };
    const trackDescendants = (cliPid: number) => {
      const tracker = descendantPoll.track(cliPid);
      const work = () => {
        tracker.work();
        startPolling();
      };
      work();
      const stop = tracker.leftovers.pipe(
        Effect.map((rows) => {
          for (const row of rows) killClaudeDescendant(row);
        }),
      );
      return { refresh: tracker.refresh, work, settle: tracker.settle, stop };
    };

    // The open span below is the tracing boundary for both attempts.
    const openQuery = Effect.fnUntraced(function* (input: ClaudeAgentSdkQueryOpenInput) {
      const protocolLogger = makeClaudeAgentSdkProtocolLogger({
        nativeEventLogger,
        threadId: input.threadId,
        providerSessionId: input.providerSessionId,
      });
      const logProtocolEvent = (event: ClaudeAgentSdkProtocolLogEvent) =>
        protocolLogger === undefined ? Effect.void : protocolLogger(event);
      // A failed open shuts down its queue before retrying, so the old CLI cannot take the prompt.
      const promptQueue = yield* Queue.unbounded<SDKUserMessage>();
      const prompt = Stream.fromQueue(promptQueue).pipe(
        Stream.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause) ? Stream.empty : Stream.failCause(cause),
        ),
        Stream.toAsyncIterable,
      );
      // Send MCP credentials over stdin to keep them out of SDK argv and inherited command environments.
      const { mcpServers, ...sdkOptions } = input.options;
      // Jobs the agent starts inherit the thread, so port discovery can attribute their servers.
      let resumeSessionAt = sdkOptions.resumeSessionAt;
      let endsOnFailedRequest = false;
      if (input.resume && sdkOptions.resume !== undefined) {
        const messages = yield* runClaudeWorker({
          method: "getSessionMessages",
          sessionId: sdkOptions.resume,
          options: sdkOptions.cwd === undefined ? {} : { dir: sdkOptions.cwd },
          environment: sdkOptions.env ?? hostEnvironment,
        }).pipe(
          Effect.flatMap(decodeClaudeHistoryMessages),
          Effect.mapError((cause) => queryRunnerError(cause, "getSessionMessages")),
          Effect.provideService(ChildProcessSpawner.ChildProcessSpawner, spawner),
          Effect.provideService(Path.Path, path),
        );
        const boundary =
          resumeSessionAt === undefined
            ? messages.length
            : messages.findIndex((message) => message.uuid === resumeSessionAt) + 1;
        const history = messages.slice(0, boundary);
        endsOnFailedRequest = claudeHistoryEndsOnFailedRequest(history);
        resumeSessionAt = claudeResumeSessionAt(history) ?? resumeSessionAt;
      }
      const queryOptions = {
        ...sdkOptions,
        ...(resumeSessionAt === undefined ? {} : { resumeSessionAt }),
        env: {
          ...(sdkOptions.env ?? hostEnvironment),
          // The CLI would re-run a failed request by itself, then run the resume prompt as a second turn.
          ...(input.resume && !endsOnFailedRequest
            ? {
                CLAUDE_CODE_RESUME_INTERRUPTED_TURN: "1",
                CLAUDE_CODE_RESUME_REASON: "user_resume",
              }
            : {}),
        },
      };
      // The SDK can prepend a scope wrapper to native binaries; script entries run through node.
      const binaryPath = queryOptions.pathToClaudeCodeExecutable;
      const launch =
        binaryPath === undefined || CLAUDE_SCRIPT_EXTENSIONS.some((ext) => binaryPath.endsWith(ext))
          ? undefined
          : yield* agentScope.wrap({
              command: binaryPath,
              args: [],
              name: "claude",
              threadId: input.threadId,
              env: queryOptions.env,
            });
      const options =
        launch === undefined || launch.args.length === 0
          ? queryOptions
          : {
              ...queryOptions,
              pathToClaudeCodeExecutable: launch.command,
              executableArgs: [...launch.args, ...(queryOptions.executableArgs ?? [])],
            };
      const unit = launch?.unit;
      const stopScope = unit === undefined ? undefined : () => void runFork(agentScope.stop(unit));
      // Only a CLI that fails before its first message explains itself on
      // stderr. The known root refusal becomes a curated failure; any other
      // stderr can hold private text, so it stays out of turn failures.
      let stderrTail = "";
      let stderrClosed: Promise<void> = Promise.resolve();
      let answered = false;
      let conversationMissing = false;
      const appendStderr = (text: string) => {
        if (answered) return;
        stderrTail = (stderrTail + text).slice(-CLAUDE_STDERR_TAIL_LENGTH);
      };
      let descendants: ReturnType<typeof trackDescendants> | undefined;
      const spawnProcess =
        options.spawnClaudeCodeProcess ??
        ((spawnOptions: ClaudeSpawnOptions) => {
          if (platform !== "win32") {
            // Node can report "exit" before it has read the stderr the CLI wrote.
            let stderrDone = () => {};
            stderrClosed = new Promise((resolve) => (stderrDone = resolve));
            const child = spawnClaudeProcessGroup(
              spawnOptions,
              stopScope,
              appendStderr,
              stderrDone,
              providerProcesses.register,
            );
            if (unit === undefined && child.pid !== undefined) {
              const tracker = trackDescendants(child.pid);
              child.once("exit", () => runFork(tracker.stop));
              descendants = tracker;
            }
            return child;
          }
          const child = SpawnWorker.spawnPiped(spawnOptions.command, spawnOptions.args, {
            cwd: spawnOptions.cwd,
            env: spawnOptions.env,
            signal: spawnOptions.signal,
            windowsHide: true,
          });
          child.stderr.setEncoding("utf8").on("data", (chunk: string) => options.stderr?.(chunk));
          return child;
        });
      let spawnedProcess: ClaudeSpawnedProcess | undefined;
      let processExited = false;
      let processExit: Promise<void> | undefined;
      const spawnClaudeCodeProcess = (spawnOptions: ClaudeSpawnOptions) => {
        const child = spawnProcess(spawnOptions);
        spawnedProcess = child;
        processExited = child.exitCode !== null || child.signalCode != null;
        processExit = new Promise<void>((resolve) => {
          if (processExited) resolve();
          else
            child.once("exit", () => {
              processExited = true;
              resolve();
            });
        });
        return child;
      };
      const queryRuntime = yield* Effect.uninterruptibleMask((restore) =>
        Effect.try({
          try: () =>
            withoutClaudeCanUseToolShadowedWarning(() =>
              query({
                prompt,
                options: { ...options, spawnClaudeCodeProcess },
              }),
            ),
          catch: (cause) => queryRunnerError(cause, "query"),
        }).pipe(
          Effect.tap((queryRuntime) =>
            restore(
              Effect.gen(function* () {
                if (mcpServers !== undefined) {
                  const timedOut = (phase: ClaudeMcpRegistrationTimeoutError["phase"]) => () =>
                    Effect.logWarning("orchestration-v2.claude-mcp-registration-timeout", {
                      threadId: input.threadId,
                      providerSessionId: input.providerSessionId,
                      phase,
                    }).pipe(
                      Effect.andThen(
                        Effect.fail(
                          queryRunnerError(new ClaudeMcpRegistrationTimeoutError({ phase }), phase),
                        ),
                      ),
                    );
                  yield* Effect.promise(() =>
                    queryRuntime.initializationResult().catch(() => undefined),
                  ).pipe(
                    Effect.timeoutOrElse({
                      duration: CLAUDE_BOOT_TIMEOUT,
                      orElse: timedOut("initialize"),
                    }),
                  );
                  // Errors and mcp_status can echo headers; log only server names.
                  const failed = yield* Effect.tryPromise({
                    try: () => queryRuntime.setMcpServers(mcpServers),
                    catch: (cause) => queryRunnerError(cause, "setMcpServers"),
                  }).pipe(
                    Effect.map((result) => Object.keys(result.errors)),
                    Effect.orElseSucceed(() => Object.keys(mcpServers)),
                    Effect.timeoutOrElse({
                      duration: CLAUDE_MCP_REGISTRATION_TIMEOUT,
                      orElse: timedOut("setMcpServers"),
                    }),
                  );
                  if (failed.length > 0) {
                    yield* Effect.logWarning("orchestration-v2.claude-mcp-servers-unavailable", {
                      threadId: input.threadId,
                      servers: failed,
                    });
                  }
                }
                yield* logProtocolEvent({
                  direction: "outgoing",
                  stage: "decoded",
                  payload: {
                    type: "query.open",
                    options: loggedClaudeQueryOptions(input.options),
                  },
                });
              }),
            ).pipe(
              Effect.onError(() =>
                Queue.shutdown(promptQueue).pipe(
                  // SDK disposal can return before process exit; await the owned child's exit before retrying.
                  Effect.andThen(
                    Effect.tryPromise({
                      try: async () => {
                        if (spawnedProcess !== undefined && !processExited) {
                          spawnedProcess.kill("SIGKILL");
                        }
                        await processExit;
                      },
                      catch: (cause) => queryRunnerError(cause, "close"),
                    }).pipe(Effect.timeout("10 seconds")),
                  ),
                  Effect.ensuring(
                    Effect.tryPromise({
                      try: () => queryRuntime[Symbol.asyncDispose](),
                      catch: (cause) => queryRunnerError(cause, "close"),
                    }).pipe(Effect.orDie),
                  ),
                  Effect.orDie,
                ),
              ),
            ),
          ),
        ),
      );

      return {
        messages: Stream.fromAsyncIterable(
          claudeQueryMessages(queryRuntime),
          (cause) => cause,
        ).pipe(
          Stream.catch((cause) =>
            Stream.fromEffect(
              Effect.gen(function* () {
                if (!answered) {
                  yield* Effect.promise(() => stderrClosed).pipe(
                    Effect.timeoutOption(CLAUDE_STDERR_DRAIN_TIMEOUT),
                  );
                }
                const refusedRoot = !answered && stderrTail.includes(CLAUDE_ROOT_REFUSAL);
                const startupExit = answered ? undefined : claudeProcessExit(cause);
                if (startupExit !== undefined) {
                  // The turn failure omits this output, so the log is the only place it is kept.
                  yield* Effect.logWarning("orchestration-v2.claude-startup-exit", {
                    threadId: input.threadId,
                    status: startupExit.status,
                    stderr: stderrTail,
                  });
                }
                return yield* queryRunnerError(
                  refusedRoot
                    ? new ClaudeCodeRootRefusalError({ cause })
                    : conversationMissing ||
                        (!answered && stderrTail.includes(CLAUDE_CONVERSATION_NOT_FOUND))
                      ? new ClaudeConversationNotFoundError({ cause })
                      : startupExit !== undefined
                        ? new ClaudeCodeStartupExitError({
                            status: startupExit.status,
                            guidance: providerProcessExitGuidance(stderrTail),
                            cause,
                          })
                        : cause,
                  "fromAsyncIterable",
                );
              }),
            ),
          ),
          Stream.tap((message) =>
            Effect.sync(() => {
              answered = true;
              if (
                message.type === "result" &&
                message.subtype !== "success" &&
                message.errors.some((error) => error.startsWith(CLAUDE_CONVERSATION_NOT_FOUND))
              ) {
                conversationMissing = true;
              }
            }),
          ),
          // The result waits for the turn's last tree read, so a session closed on it keeps that job.
          Stream.tap((message) =>
            descendants === undefined
              ? Effect.void
              : message.type === "result"
                ? descendants.settle
                : message.type === "assistant"
                  ? Effect.sync(descendants.work)
                  : Effect.void,
          ),
          Stream.tap((message) =>
            logProtocolEvent({
              direction: "incoming",
              stage: "decoded",
              payload: message,
            }),
          ),
        ),
        offer: (message, onQueued) =>
          Effect.uninterruptibleMask((restore) =>
            restore(Queue.offer(promptQueue, message)).pipe(
              Effect.tap(() =>
                Effect.sync(() => {
                  descendants?.work();
                  onQueued?.();
                }),
              ),
            ),
          ).pipe(
            Effect.asVoid,
            Effect.tap(() =>
              logProtocolEvent({
                direction: "outgoing",
                stage: "decoded",
                payload: {
                  type: "prompt.offer",
                  message,
                },
              }),
            ),
          ),
        setModel: (model) =>
          Effect.tryPromise({
            try: () => queryRuntime.setModel(model),
            catch: (cause) => queryRunnerError(cause, "setModel"),
          }).pipe(
            Effect.tap(() =>
              logProtocolEvent({
                direction: "outgoing",
                stage: "decoded",
                payload: {
                  type: "query.set_model",
                  model,
                },
              }),
            ),
          ),
        applyFlagSettings: (settings) =>
          Effect.tryPromise({
            try: () => queryRuntime.applyFlagSettings(settings),
            catch: (cause) => queryRunnerError(cause, "applyFlagSettings"),
          }).pipe(
            Effect.tap(() =>
              logProtocolEvent({
                direction: "outgoing",
                stage: "decoded",
                payload: {
                  type: "query.apply_flag_settings",
                  settings,
                },
              }),
            ),
          ),
        setPermissionMode: (mode) =>
          Effect.tryPromise({
            try: () => queryRuntime.setPermissionMode(mode),
            catch: (cause) => queryRunnerError(cause, "setPermissionMode"),
          }).pipe(
            Effect.tap(() =>
              logProtocolEvent({
                direction: "outgoing",
                stage: "decoded",
                payload: {
                  type: "query.set_permission_mode",
                  mode,
                },
              }),
            ),
          ),
        renameSession: (title) =>
          Effect.tryPromise({
            try: () =>
              sendClaudeControlRequest(queryRuntime, {
                subtype: "rename_session",
                title,
                source: "host",
              }),
            catch: (cause) => queryRunnerError(cause, "renameSession"),
          }).pipe(
            Effect.asVoid,
            Effect.tap(() =>
              logProtocolEvent({
                direction: "outgoing",
                stage: "decoded",
                payload: {
                  type: "query.rename_session",
                  title,
                },
              }),
            ),
          ),
        stopTask: (taskId) =>
          Effect.tryPromise({
            try: () => queryRuntime.stopTask(taskId),
            catch: (cause) => queryRunnerError(cause, "stopTask"),
          }).pipe(
            Effect.tap(() =>
              logProtocolEvent({
                direction: "outgoing",
                stage: "decoded",
                payload: { type: "query.stop_task", taskId },
              }),
            ),
          ),
        backgroundTasks: (toolUseId) =>
          Effect.tryPromise({
            try: () => queryRuntime.backgroundTasks(toolUseId),
            catch: (cause) => queryRunnerError(cause, "backgroundTasks"),
          }).pipe(
            Effect.tap(() =>
              logProtocolEvent({
                direction: "outgoing",
                stage: "decoded",
                payload: { type: "query.background_tasks", toolUseId },
              }),
            ),
          ),
        mcpServerStatus: Effect.tryPromise({
          try: () => queryRuntime.mcpServerStatus(),
          catch: (cause) => queryRunnerError(cause, "mcpServerStatus"),
        }),
        mcpAuthenticate: (server) =>
          Effect.tryPromise({
            try: () =>
              sendClaudeControlRequest(queryRuntime, {
                subtype: "mcp_authenticate",
                serverName: server,
              }),
            catch: (cause) => queryRunnerError(cause, "mcpAuthenticate"),
          }).pipe(
            Effect.flatMap(decodeClaudeMcpAuthenticateReply),
            Effect.map((reply) =>
              reply.requiresUserAction === true && reply.authUrl !== undefined
                ? reply.authUrl
                : null,
            ),
            Effect.mapError((cause) => queryRunnerError(cause, "mcpAuthenticate")),
          ),
        mcpSubmitOAuthCallbackUrl: ({ server, callbackUrl }) =>
          Effect.tryPromise({
            try: () =>
              sendClaudeControlRequest(queryRuntime, {
                subtype: "mcp_oauth_callback_url",
                serverName: server,
                callbackUrl,
              }),
            catch: (cause) => queryRunnerError(cause, "mcpSubmitOAuthCallbackUrl"),
          }).pipe(Effect.asVoid),
        reconnectMcpServer: (server) =>
          Effect.tryPromise({
            try: () => queryRuntime.reconnectMcpServer(server),
            catch: (cause) => queryRunnerError(cause, "reconnectMcpServer"),
          }),
        interrupt: Effect.tryPromise({
          try: () => queryRuntime.interrupt(),
          catch: (cause) => queryRunnerError(cause, "interrupt"),
        }).pipe(
          Effect.tap(() =>
            logProtocolEvent({
              direction: "outgoing",
              stage: "decoded",
              payload: {
                type: "query.interrupt",
              },
            }),
          ),
        ),
        // A job started since the last poll is recorded before the CLI is told to exit.
        close: Effect.suspend(() =>
          processExited || descendants === undefined ? Effect.void : descendants.refresh,
        ).pipe(
          Effect.andThen(Queue.shutdown(promptQueue)),
          Effect.andThen(closeClaudeQuery(queryRuntime)),
          Effect.tap(() =>
            logProtocolEvent({
              direction: "outgoing",
              stage: "decoded",
              payload: {
                type: "query.close",
              },
            }),
          ),
        ),
      } satisfies ClaudeAgentSdkQuerySession;
    });

    return ClaudeAgentSdkQueryRunner.of({
      allocateSessionId: random.uuidV4(),
      open: Effect.fn("ClaudeAgentSdkQueryRunner.open")(function* (
        input: ClaudeAgentSdkQueryOpenInput,
      ) {
        return yield* openQuery(input);
      }),
      subagentLaunchToolUseId: Effect.fn("ClaudeAgentSdkQueryRunner.subagentLaunchToolUseId")(
        function* (input: ClaudeAgentSdkSubagentLookupInput) {
          const protocolLogger = makeClaudeAgentSdkProtocolLogger({
            nativeEventLogger,
            threadId: input.threadId,
            providerSessionId: input.providerSessionId,
          });
          const logProtocolEvent = (event: ClaudeAgentSdkProtocolLogEvent) =>
            protocolLogger === undefined ? Effect.void : protocolLogger(event);
          yield* logProtocolEvent({
            direction: "outgoing",
            stage: "decoded",
            payload: {
              type: "subagent.lookup",
              sessionId: input.sessionId,
              agentId: input.agentId,
            },
          });
          const messages = yield* Effect.tryPromise({
            try: () =>
              getSubagentMessages(input.sessionId, input.agentId, {
                ...(input.dir === null ? {} : { dir: input.dir }),
                limit: 1,
              }),
            catch: (cause) => queryRunnerError(cause, "getSubagentMessages"),
          });
          const toolUseId = messages[0]?.parent_tool_use_id ?? null;
          yield* logProtocolEvent({
            direction: "incoming",
            stage: "decoded",
            payload: { type: "subagent.found", toolUseId },
          });
          return toolUseId;
        },
      ),
      subagentModel: Effect.fn("ClaudeAgentSdkQueryRunner.subagentModel")(function* (
        input: ClaudeAgentSdkSubagentLookupInput,
      ) {
        const messages = yield* Effect.tryPromise({
          try: () =>
            getSubagentMessages(
              input.sessionId,
              input.agentId,
              input.dir === null ? {} : { dir: input.dir },
            ),
          catch: (cause) => queryRunnerError(cause, "getSubagentMessages"),
        });
        return (
          messages
            .toReversed()
            .flatMap((message) =>
              message.type === "assistant" ? [text(field(message.message, "model"))] : [],
            )
            .find((model) => model !== undefined) ?? null
        );
      }),
      assertComplete: Effect.void,
    });
  }),
);
