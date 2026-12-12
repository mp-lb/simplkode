import { remoteWebSocketConstructor } from "../RemoteWebSocket.ts";
import type { DrivenComputers } from "./driveComputers.ts";

/**
 * A WebSocket constructor for clients of one computer in the fleet: each
 * socket waits up to `waitMs` for the computer to be online (its link is
 * the only thing that retries reaching it), then opens a stream to the
 * URL's path on it, or fails so the client tries again later.
 */
export const computerWebSocket = (
  computers: Pick<DrivenComputers, "computers" | "open">,
  id: string,
  waitMs = 8_000,
) =>
  remoteWebSocketConstructor(
    { open: (path, handlers) => computers.open(id, path, handlers) },
    () =>
      new Promise<boolean>((resolve) => {
        const started = Date.now();

        const check = () => {
          const computer = computers.computers().find((one) => one.id === id);
          if (computer?.state.status === "online") return resolve(true);
          if (Date.now() - started > waitMs) return resolve(false);
          setTimeout(check, 50);
        };

        check();
      }),
  );
