// simplkode dev tool (not from T3 Code).
import type { FleetScenario } from "../FleetScenario.ts";

/**
 * Rows the fleet's stages must make pass (see docs/internals/fleet.md).
 * Each gets a `run` when its stage is built.
 */
export const planned: ReadonlyArray<FleetScenario> = [
  {
    name: "retriedStartMakesOneChat",
    stage: 2,
    description:
      "A new chat whose answer is lost to a drop is sent again with the same id: one chat",
  },
  {
    name: "replyWhileOffline",
    stage: 2,
    description:
      "A reply sent while the computer is offline shows not started, and is sent once when it's back",
  },
  {
    name: "secondComputerJoins",
    stage: 3,
    description:
      "A second computer on the account doesn't replace the first: both stay connected",
  },
  {
    name: "relayForgetsDevices",
    stage: 3,
    description:
      "The relay restarts and forgets the device list; every device comes back on its own",
  },
  {
    name: "existingPhoneKeepsWorking",
    stage: 4,
    description:
      "A phone paired with the PIN keeps working after its computer moves to device keys",
  },
  {
    name: "firstCallAfterReconnect",
    stage: 5,
    description:
      "A call made as the link comes back waits for the computer instead of failing (one retry owner per computer)",
  },
  {
    name: "phoneDrivesTwoComputers",
    stage: 5,
    description:
      "A phone lists both computers' chats, labelled, and changes a chat on each",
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
    name: "windowDrivesOtherComputer",
    stage: 6,
    description:
      "A desktop window starts a chat on another computer, then that computer drops mid-start",
  },
  {
    name: "newDeviceAnnounced",
    stage: 7,
    description: "A new device signs in: every other device announces it",
  },
  {
    name: "removedDeviceRefused",
    stage: 7,
    description:
      "A removed device is cut off and refused, even after the relay restarts",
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
