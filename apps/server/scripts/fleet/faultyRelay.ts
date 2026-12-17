// simplkode dev tool (not from T3 Code).
import { startRelay, testCloud } from "@mp-lb/simplkode-remote-relay";
import { type FaultyLink, faultyLink } from "./faultyLink.ts";

// Tokens are "token-<account>"; anything else is refused.
const accountOf = (token: string) =>
  token.startsWith("token-") ? token.slice("token-".length) : null;

const limits = { connectionsPerAddress: 1000, waitMs: 60_000 };

/**
 * The real relay, with a faulty link in front of each device (see
 * `faultyLink`), a way to restart it, forgetting everything it held, and
 * one to refuse every token (as when the account's tokens go bad).
 */
export const faultyRelay = async () => {
  let refusing = false;
  const verifyToken = async (token: string) =>
    refusing ? null : accountOf(token);
  const { cloud, close } = testCloud(process.env.TEST_MONGODB_URL);
  let relay = await startRelay({ cloud, verifyToken, limits });
  const port = relay.port;
  const links: Array<FaultyLink> = [];

  return {
    /** A new device's link: give the device its `url` as the relay's. */
    link: async () => {
      const link = await faultyLink(() => port);
      links.push(link);
      return link;
    },
    /** Refuses every token from now on, or stops refusing them. */
    refuseTokens: (refuse: boolean) => {
      refusing = refuse;
    },
    /** Stops the relay, waits `downMs`, and starts it again on its port. */
    restart: async (downMs = 0) => {
      await relay.stop();
      await new Promise((resolve) => setTimeout(resolve, downMs));
      relay = await startRelay({ cloud, verifyToken, limits, port });
    },
    stop: async () => {
      await Promise.all(links.map((link) => link.stop()));
      await relay.stop();
      await close();
    },
  };
};

export type FaultyRelay = Awaited<ReturnType<typeof faultyRelay>>;
