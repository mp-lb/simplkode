import type { RemoteAdapter } from "./RemoteAdapter.ts";

/** A test adapter: every stream sends back what it's sent, whatever its path. */
export const echoAdapter: RemoteAdapter = {
  open: (_path, { onMessage, onClose }) => ({
    send: (data) => onMessage(data),
    close: () => onClose(),
  }),
};
