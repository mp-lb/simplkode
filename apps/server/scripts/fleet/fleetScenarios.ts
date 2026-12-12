// simplkode dev tool (not from T3 Code).
import type { FleetScenario } from "./FleetScenario.ts";
import { computerLinkCut } from "./scenarios/computerLinkCut.ts";
import { computerOffline } from "./scenarios/computerOffline.ts";
import { deadSocket } from "./scenarios/deadSocket.ts";
import { dropAfterSending } from "./scenarios/dropAfterSending.ts";
import { firstCallAfterReconnect } from "./scenarios/firstCallAfterReconnect.ts";
import { headlessComputer } from "./scenarios/headlessComputer.ts";
import { newDeviceAnnounced } from "./scenarios/newDeviceAnnounced.ts";
import { olderComputer } from "./scenarios/olderComputer.ts";
import { otherAccount } from "./scenarios/otherAccount.ts";
import { phoneDrivesTwoComputers } from "./scenarios/phoneDrivesTwoComputers.ts";
import { phoneLinkCut } from "./scenarios/phoneLinkCut.ts";
import { relayForgetsDevices } from "./scenarios/relayForgetsDevices.ts";
import { relayRestart } from "./scenarios/relayRestart.ts";
import { removedDeviceRefused } from "./scenarios/removedDeviceRefused.ts";
import { replyWhileOffline } from "./scenarios/replyWhileOffline.ts";
import { repeatedSendOnce } from "./scenarios/repeatedSendOnce.ts";
import { retriedStartMakesOneChat } from "./scenarios/retriedStartMakesOneChat.ts";
import { secondComputerJoins } from "./scenarios/secondComputerJoins.ts";
import { serverRestart } from "./scenarios/serverRestart.ts";
import { signsInAndDrives } from "./scenarios/signsInAndDrives.ts";
import { settingsFollowYou } from "./scenarios/settingsFollowYou.ts";
import { slowLinks } from "./scenarios/slowLinks.ts";
import { tokenRefusedMidStream } from "./scenarios/tokenRefusedMidStream.ts";
import { windowDrivesOtherComputer } from "./scenarios/windowDrivesOtherComputer.ts";

/** The fleet's failure table, in the order it runs. */
export const fleetScenarios: ReadonlyArray<FleetScenario> = [
  signsInAndDrives,
  otherAccount,
  phoneLinkCut,
  computerLinkCut,
  slowLinks,
  deadSocket,
  dropAfterSending,
  computerOffline,
  relayRestart,
  serverRestart,
  retriedStartMakesOneChat,
  repeatedSendOnce,
  secondComputerJoins,
  relayForgetsDevices,
  phoneDrivesTwoComputers,
  windowDrivesOtherComputer,
  newDeviceAnnounced,
  removedDeviceRefused,
  olderComputer,
  headlessComputer,
  settingsFollowYou,
  firstCallAfterReconnect,
  tokenRefusedMidStream,
  replyWhileOffline,
];
