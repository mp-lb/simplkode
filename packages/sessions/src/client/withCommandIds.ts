import { CommandId } from "../rpc/CommandId.ts";
import { SessionId } from "../session/SessionId.ts";
import { newClientId } from "./newClientId.ts";
import { retryLostCalls } from "./retryLostCalls.ts";
import type { SessionsClient } from "./makeSessionsClient.ts";

type Call<K extends keyof SessionsClient> = SessionsClient[K];

/**
 * The client with every call that changes something made safe to retry:
 * each gets an id made here (a `commandId`, or `start`'s and `import`'s
 * session `id`) unless the caller gave one, and is tried again with it
 * while it's lost on the way. The computer carries each out once, so the
 * outcome is the first try's, never a second chat or a doubled message.
 */
export const withCommandIds = (client: SessionsClient): SessionsClient => {
  const withId = <
    K extends
      | "send"
      | "unqueue"
      | "sendNow"
      | "rewind"
      | "stop"
      | "delete"
      | "respond"
      | "answerSecret"
      | "update",
  >(
    name: K,
  ): Call<K> =>
    ((payload: Parameters<Call<K>>[0], options?: Parameters<Call<K>>[1]) =>
      retryLostCalls(
        (client[name] as (p: unknown, o?: unknown) => ReturnType<Call<K>>)(
          {
            ...payload,
            commandId: payload.commandId ?? CommandId.make(newClientId()),
          },
          options,
        ),
      )) as Call<K>;

  const withSessionId = <K extends "start" | "import">(name: K): Call<K> =>
    ((payload: Parameters<Call<K>>[0], options?: Parameters<Call<K>>[1]) =>
      retryLostCalls(
        (client[name] as (p: unknown, o?: unknown) => ReturnType<Call<K>>)(
          { ...payload, id: payload.id ?? SessionId.make(newClientId()) },
          options,
        ),
      )) as Call<K>;

  return {
    ...client,
    start: withSessionId("start"),
    import: withSessionId("import"),
    send: withId("send"),
    unqueue: withId("unqueue"),
    sendNow: withId("sendNow"),
    rewind: withId("rewind"),
    stop: withId("stop"),
    delete: withId("delete"),
    respond: withId("respond"),
    answerSecret: withId("answerSecret"),
    update: withId("update"),
  };
};
