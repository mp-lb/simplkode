import type { ThreadId } from "@mp-lb/simplkode-contracts";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";
import { activeThreads } from "./activeThreads.ts";
import { answerSecret } from "./answerSecret.ts";
import { checkProvider } from "./checkProvider.ts";
import { commandReceipt } from "./commandReceipt.ts";
import { attachmentUrl } from "./attachmentUrl.ts";
import { dispatchCommand } from "./dispatchCommand.ts";
import { fileUrl } from "./fileUrl.ts";
import { generateJson } from "./generateJson.ts";
import { launchThread } from "./launchThread.ts";
import { nativeSubagent } from "./nativeSubagent.ts";
import { nativeSubagentTask } from "./nativeSubagentTask.ts";
import { providerChanges } from "./providerChanges.ts";
import { providerStates } from "./providerStates.ts";
import { providers } from "./providers.ts";
import { readThread } from "./readThread.ts";
import { sessionThreads } from "./sessionThreads.ts";
import { refreshWorkspaceSnapshot } from "./refreshWorkspaceSnapshot.ts";
import { signInProvider } from "./signInProvider.ts";
import { signOutProvider } from "./signOutProvider.ts";
import { subagentChanges } from "./subagentChanges.ts";
import { testProvider } from "./testProvider.ts";
import { threadChanges } from "./threadChanges.ts";
import { threadListChanges } from "./threadListChanges.ts";
import { uploadUrl } from "./uploadUrl.ts";
import { writeHistory } from "./writeHistory.ts";

type EngineServices =
  | Effect.Services<ReturnType<typeof launchThread>>
  | Effect.Services<ReturnType<typeof dispatchCommand>>
  | Effect.Services<ReturnType<typeof commandReceipt>>
  | Effect.Services<ReturnType<typeof answerSecret>>
  | Effect.Services<ReturnType<typeof readThread>>
  | Effect.Services<ReturnType<typeof nativeSubagent>>
  | Effect.Services<ReturnType<typeof nativeSubagentTask>>
  | Effect.Services<ReturnType<typeof attachmentUrl>>
  | Effect.Services<ReturnType<typeof fileUrl>>
  | Effect.Services<ReturnType<typeof uploadUrl>>
  | Effect.Services<ReturnType<typeof writeHistory>>
  | Effect.Services<ReturnType<typeof generateJson>>
  | Effect.Services<ReturnType<typeof checkProvider>>
  | Effect.Services<ReturnType<typeof testProvider>>
  | Effect.Services<ReturnType<typeof signInProvider>>
  | Effect.Services<ReturnType<typeof signOutProvider>>
  | Effect.Services<typeof activeThreads>
  | Effect.Services<ReturnType<typeof sessionThreads>>
  | Effect.Services<typeof providers>
  | Effect.Services<ReturnType<typeof refreshWorkspaceSnapshot>>
  | Stream.Services<ReturnType<typeof threadChanges>>
  | Stream.Services<ReturnType<typeof subagentChanges>>
  | Stream.Services<typeof threadListChanges>
  | Stream.Services<typeof providerChanges>
  | Stream.Services<typeof providerStates>;

/**
 * The engine operations sessions use, with the server's services captured
 * once, so calls need nothing from their caller.
 */
export const makeEngine = Effect.gen(function* () {
  const services = yield* Effect.context<EngineServices>();
  const run = <A, E>(effect: Effect.Effect<A, E, EngineServices>) =>
    Effect.provide(effect, services);
  const follow = <A, E>(stream: Stream.Stream<A, E, EngineServices>) =>
    Stream.provideContext(stream, services);

  return {
    launchThread: (input: Parameters<typeof launchThread>[0]) =>
      run(launchThread(input)),
    dispatch: (command: Parameters<typeof dispatchCommand>[0]) =>
      run(dispatchCommand(command)),
    receipt: (commandId: Parameters<typeof commandReceipt>[0]) =>
      run(commandReceipt(commandId)),
    answerSecret: (input: Parameters<typeof answerSecret>[0]) =>
      run(answerSecret(input)),
    writeHistory: (input: Parameters<typeof writeHistory>[0]) =>
      run(writeHistory(input)),
    readThread: (threadId: ThreadId, earlierPages?: number) =>
      run(readThread(threadId, earlierPages)),
    nativeSubagent: (threadId: ThreadId) => run(nativeSubagent(threadId)),
    nativeSubagentTask: (parentThreadId: ThreadId, childThreadId: ThreadId) =>
      run(nativeSubagentTask(parentThreadId, childThreadId)),
    threadChanges: (threadId: ThreadId, afterSequence: number) =>
      follow(threadChanges(threadId, afterSequence)),
    subagentChanges: (
      parentThreadId: ThreadId,
      childThreadId: ThreadId,
      afterSequence: number,
    ) => follow(subagentChanges(parentThreadId, childThreadId, afterSequence)),
    activeThreads: run(activeThreads),
    sessionThreads: (rootThreadId: ThreadId) =>
      run(sessionThreads(rootThreadId)),
    threadListChanges: follow(threadListChanges),
    providers: run(providers),
    refreshWorkspaceSnapshot: (
      input: Parameters<typeof refreshWorkspaceSnapshot>[0],
    ) => run(refreshWorkspaceSnapshot(input)),
    providerChanges: follow(providerChanges),
    providerStates: follow(providerStates),
    checkProvider: (id: Parameters<typeof checkProvider>[0]) =>
      run(checkProvider(id)),
    testProvider: (id: Parameters<typeof testProvider>[0]) =>
      run(testProvider(id)),
    signInProvider: (...input: Parameters<typeof signInProvider>) =>
      run(signInProvider(...input)),
    signOutProvider: (id: Parameters<typeof signOutProvider>[0]) =>
      run(signOutProvider(id)),
    uploadUrl: (input: Parameters<typeof uploadUrl>[0]) =>
      run(uploadUrl(input)),
    attachmentUrl: (id: Parameters<typeof attachmentUrl>[0]) =>
      run(attachmentUrl(id)),
    fileUrl: (path: string) => run(fileUrl(path)),
    generateJson: (input: Parameters<typeof generateJson>[0]) =>
      run(generateJson(input)),
  };
});
