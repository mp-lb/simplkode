// The remote-control bridge, for local testing until it moves into the
// simplcode CLI:
//   node src/main.ts pair [--relay ws://<this computer>:4790] [--web http://<this computer>:4791]
//   node src/main.ts run
//   node src/main.ts unpair
// `run` uses the echo adapter for now. The defaults use this computer's
// network address, so a phone on the same network can reach the relay and
// the phone page (run them with `zap up` in the remote profile).
import { networkInterfaces } from "node:os";
import { parseArgs } from "node:util";
import { newPairing, pairingLink } from "@mp-lb/simplcode-remote-protocol";
import QRCode from "qrcode";
import { echoAdapter } from "./echoAdapter.ts";
import {
  defaultPairingFile,
  loadPairing,
  removePairing,
  savePairing,
} from "./pairingFile.ts";
import { startBridge } from "./startBridge.ts";

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { relay: { type: "string" }, web: { type: "string" } },
});

const file = defaultPairingFile();

// This computer's address on the local network, for links a phone can open.
const lanAddress = () =>
  Object.values(networkInterfaces())
    .flat()
    .find((address) => address?.family === "IPv4" && !address.internal)
    ?.address ?? "127.0.0.1";

switch (positionals[0]) {
  case "pair": {
    const host = lanAddress();

    const pairing = newPairing(
      values.relay ?? `ws://${host}:${process.env.REMOTE_RELAY_PORT ?? 4790}`,
    );

    await savePairing(file, pairing);

    const link = pairingLink(
      values.web ?? `http://${host}:${process.env.REMOTE_WEB_PORT ?? 4791}/`,
      pairing,
    );

    console.log(await QRCode.toString(link, { type: "terminal", small: true }));
    console.log(`Open on your phone: ${link}`);
    console.log("Then run the bridge: node src/main.ts run");
    break;
  }

  case "run": {
    const pairing = await loadPairing(file);

    if (!pairing) {
      console.error("Not paired. Run: node src/main.ts pair");
      process.exit(1);
    }

    const bridge = startBridge({
      pairing,
      adapter: echoAdapter,
      onStatus: (status) => {
        console.log(`Bridge: ${status}`);

        if (status === "replaced") {
          console.error("Another bridge took over this pairing; stopping.");
          process.exit(1);
        }
      },
    });

    const stop = () => {
      bridge.stop();
      process.exit(0);
    };

    process.on("SIGINT", stop);
    process.on("SIGTERM", stop);
    break;
  }

  case "unpair":
    await removePairing(file);
    console.log("Unpaired: the phone can no longer connect.");
    break;
  default:
    console.error("Usage: node src/main.ts pair|run|unpair");
    process.exit(1);
}
