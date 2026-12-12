// simplkode dev tool (not from T3 Code).
import type { FleetScenario } from "../FleetScenario.ts";

/**
 * Rows the fleet's stages must make pass (see docs/internals/fleet.md).
 * Each gets a `run` when its stage is built.
 */
export const planned: ReadonlyArray<FleetScenario> = [
  {
    name: "replyWhileOffline",
    stage: 6,
    description:
      "A reply sent while the computer is offline shows not started, and is sent once when it's back",
  },
  {
    name: "firstCallAfterReconnect",
    stage: 5,
    description:
      "A call made as the link comes back waits for the computer instead of failing (one retry owner per computer)",
  },
  {
    name: "offlineComputerFromCache",
    stage: 5,
    description:
      "A computer offline for a day: its chats still listed from cache, with last seen",
  },
  {
    name: "tokenRefusedMidStream",
    stage: 5,
    description:
      "The account's token is refused while a chat streams: computers go offline, nothing is removed",
  },
  {
    name: "olderComputer",
    stage: 8,
    description:
      "A computer on an older API version: usable for what both support, needs update for the rest",
  },
  {
    name: "headlessComputer",
    stage: 9,
    description: "A computer started with simplkode up joins and takes chats",
  },
];
