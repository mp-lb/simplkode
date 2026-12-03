import {
  connectEndpoint,
  type EndpointStatus,
  openStreams,
  remoteWebSocketConstructor,
} from "@mp-lb/simplcode-remote-protocol";
import {
  applyTranscriptEvent,
  makeSessionsClient,
  type Session,
  type SessionId,
  type SessionsClient,
  type Transcript,
} from "@mp-lb/simplcode-sessions";
import * as Effect from "effect/Effect";
import * as Fiber from "effect/Fiber";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import { forgetPairing, storedPairing } from "./storedPairing.ts";

const element = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const statusText: Record<EndpointStatus, string> = {
  connecting: "Connecting to the relay…",
  waiting: "Waiting for your computer…",
  connected: "Connected",
  replaced: "Opened in another tab or browser. Reload to use it here.",
  closed: "Disconnected",
};

const pairing = storedPairing();

if (!pairing) {
  element("unpaired").hidden = false;
} else {
  element("paired").hidden = false;
  const streams = openStreams((envelope) => endpoint.send(envelope));
  let client: SessionsClient | null = null;
  let listing: Fiber.Fiber<unknown, unknown> | null = null;
  let watching: Fiber.Fiber<unknown, unknown> | null = null;
  let openId: SessionId | null = null;
  let transcript: Transcript | null = null;

  const stop = (fiber: Fiber.Fiber<unknown, unknown> | null) => {
    if (fiber) Effect.runFork(Fiber.interrupt(fiber));
  };

  const showList = (sessions: ReadonlyArray<Session>) => {
    const list = element("sessions");
    list.replaceChildren(
      ...sessions
        .filter((session) => session.parentId === null)
        .map((session) => {
          const item = document.createElement("li");
          const button = document.createElement("button");
          button.textContent = session.title || "Untitled";
          const status = document.createElement("span");
          status.className = "muted";
          status.textContent = session.status === "idle" ? "" : session.status;
          button.append(status);
          button.addEventListener("click", () => openSession(session.id));
          item.append(button);

          return item;
        }),
    );
  };

  const showTranscript = () => {
    element("chat-title").textContent = transcript?.session.title ?? "Loading…";
    element("entries").replaceChildren(
      ...(transcript?.entries ?? []).flatMap((entry) => {
        const item = document.createElement("li");
        item.className = entry.type;
        if (
          entry.type === "user" ||
          entry.type === "assistant" ||
          entry.type === "notice"
        )
          item.textContent = entry.text;
        else if (entry.type === "tool")
          item.textContent = `${entry.status === "running" ? "…" : "✓"} ${entry.title}`;
        else return [];

        return [item];
      }),
    );

    element("entries").lastElementChild?.scrollIntoView({ block: "end" });
  };

  const watch = (id: SessionId) => {
    stop(watching);
    if (!client) return;
    watching = Effect.runFork(
      client.watch({ id }).pipe(
        Stream.runForEach((event) =>
          Effect.sync(() => {
            transcript = applyTranscriptEvent(transcript, event);
            showTranscript();
          }),
        ),
      ),
    );
  };

  const openSession = (id: SessionId) => {
    openId = id;
    transcript = null;
    element("list-view").hidden = true;
    element("chat-view").hidden = false;
    showTranscript();
    watch(id);
  };

  element("back").addEventListener("click", () => {
    openId = null;
    stop(watching);
    watching = null;
    element("chat-view").hidden = true;
    element("list-view").hidden = false;
  });

  element<HTMLFormElement>("send").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = element<HTMLTextAreaElement>("message");
    const text = input.value.trim();
    if (!text || !client || !openId) return;
    input.value = "";
    void Effect.runPromise(
      client.send({ id: openId, prompt: { text, attachments: [] } }),
    ).catch((error: unknown) => {
      input.value = text;
      alert(`Couldn't send: ${String(error)}`);
    });
  });

  // The sessions client dials through the bridge; it's made once and kept.
  const connect = async () => {
    if (!client) {
      const scope = Effect.runSync(Scope.make());
      client = await Effect.runPromise(
        Scope.provide(
          makeSessionsClient(Effect.succeed("remote:/sessions"), {
            webSocket: remoteWebSocketConstructor(
              streams,
              () => endpoint.status() === "connected",
            ),
          }),
          scope,
        ),
      );
    }

    const current = client;
    stop(listing);
    listing = Effect.runFork(
      current
        .list()
        .pipe(
          Stream.runForEach((sessions) =>
            Effect.sync(() => showList(sessions)),
          ),
        ),
    );

    if (openId) watch(openId);
  };

  const endpoint = connectEndpoint({
    pairing,
    role: "phone",
    onEnvelope: (envelope) => streams.receive(envelope),
    onStatus: (status) => {
      element("dot").dataset.status = status;
      element("status").textContent = statusText[status];

      if (status === "connected") void connect();
      else {
        stop(listing);
        stop(watching);
        listing = null;
        watching = null;
        streams.dropAll("Lost the connection");
      }
    },
  });

  element("status").textContent = statusText[endpoint.status()];

  element("forget").addEventListener("click", () => {
    endpoint.close();
    forgetPairing();
    location.reload();
  });
}
