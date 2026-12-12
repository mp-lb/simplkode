import { SessionsRpcs } from "@mp-lb/simplkode-sessions";
import { answerSecret } from "./calls/answerSecret.ts";
import { askModel } from "./calls/askModel.ts";
import { deleteSession } from "./calls/deleteSession.ts";
import { fileUrl } from "./calls/fileUrl.ts";
import { importSession } from "./calls/importSession.ts";
import { listSessions } from "./calls/listSessions.ts";
import { prepareUpload } from "./calls/prepareUpload.ts";
import { providerCommands } from "./calls/providerCommands.ts";
import { respondToRequest } from "./calls/respondToRequest.ts";
import { rewindSession } from "./calls/rewindSession.ts";
import { sendPrompt } from "./calls/sendPrompt.ts";
import { sendQueuedNow } from "./calls/sendQueuedNow.ts";
import { startSession } from "./calls/startSession.ts";
import { stopSession } from "./calls/stopSession.ts";
import { unqueuePrompt } from "./calls/unqueuePrompt.ts";
import { updateSession } from "./calls/updateSession.ts";
import { watchFeed } from "./calls/watchFeed.ts";
import { watchProviders } from "./calls/watchProviders.ts";
import { watchSession } from "./calls/watchSession.ts";
import type { SessionsDeps } from "./SessionsDeps.ts";
import type { TokenUsageServiceShape } from "./usage/TokenUsageService.ts";

/**
 * The sessions interface's calls, each answered by the engine through
 * `deps`, and token usage by its ledger.
 */
export const sessionsHandlers = (
  deps: SessionsDeps,
  tokenUsage: TokenUsageServiceShape,
) =>
  SessionsRpcs.of({
    start: (input) => startSession(deps, input),
    import: (input) => importSession(deps, input),
    send: (input) => sendPrompt(deps, input),
    unqueue: (input) => unqueuePrompt(deps, input),
    sendNow: (input) => sendQueuedNow(deps, input),
    rewind: (input) => rewindSession(deps, input),
    stop: (input) => stopSession(deps, input),
    delete: (input) => deleteSession(deps, input),
    respond: (input) => respondToRequest(deps, input),
    answerSecret: (input) => answerSecret(deps, input),
    update: (input) => updateSession(deps, input),
    list: () => listSessions(deps),
    watch: (input) => watchSession(deps, input),
    watchFeed: (input) => watchFeed(deps, input),
    tokenUsage: () => tokenUsage.watch,
    providers: () => watchProviders(deps),
    commands: (input) => providerCommands(deps, input),
    prepareUpload: (input) => prepareUpload(deps, input),
    fileUrl: (input) => fileUrl(deps, input),
    ask: (input) => askModel(deps, input),
  });
