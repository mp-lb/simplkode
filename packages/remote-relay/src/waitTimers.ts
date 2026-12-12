import type { WebSocket } from "ws";

/**
 * Closes a connection that waits too long for the other side, so it
 * reconnects. After a deploy, Cloud Run keeps old connections on the old
 * instance for up to an hour, while new ones reach the new instance: this
 * brings both ends back together on the new one.
 */
export const waitTimers = (waitMs: number) => {
  const timers = new WeakMap<WebSocket, ReturnType<typeof setTimeout>>();

  return {
    start: (socket: WebSocket | null) => {
      if (!socket || timers.has(socket)) return;
      timers.set(
        socket,
        setTimeout(
          () => socket.close(1001, "Waited too long; reconnect"),
          waitMs,
        ),
      );
    },
    stop: (socket: WebSocket | null) => {
      if (!socket) return;
      clearTimeout(timers.get(socket));
      timers.delete(socket);
    },
  };
};
