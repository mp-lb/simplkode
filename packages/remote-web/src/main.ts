import {
  connectEndpoint,
  type EndpointStatus,
  openStreams,
  readPairingLink,
  type RemotePairing,
  type RemoteStream,
} from "@mp-lb/simplcode-remote-protocol";

// The phone keeps its pairing so it reconnects without the link again.
const STORAGE_KEY = "simplcode-remote-pairing";

const element = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;

const savedPairing = (): RemotePairing | null => {
  try {
    const value = JSON.parse(
      localStorage.getItem(STORAGE_KEY) ?? "null",
    ) as RemotePairing | null;

    return value &&
      typeof value.relayUrl === "string" &&
      typeof value.key === "string"
      ? value
      : null;
  } catch {
    return null;
  }
};

// A pairing link's key lives in the fragment; keep it, then drop it from the address bar and history.
const fromLink = readPairingLink(location.hash);

if (fromLink) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(fromLink));
  history.replaceState(null, "", location.pathname + location.search);
}

const pairing = fromLink ?? savedPairing();

// A new pairing link opened while the page is already open only changes the
// fragment; start over so it's picked up (and dropped from the address bar).
window.addEventListener("hashchange", () => {
  if (readPairingLink(location.hash)) location.reload();
});

const labels: Record<EndpointStatus, string> = {
  connecting: "Connecting to the relay…",
  waiting: "Waiting for your computer…",
  connected: "Connected to your computer",
  replaced: "Opened in another tab or browser. Reload to use it here.",
  closed: "Disconnected",
};

if (!pairing) {
  element("unpaired").hidden = false;
} else {
  element("paired").hidden = false;
  let echo: RemoteStream | null = null;
  const streams = openStreams((envelope) => endpoint.send(envelope));

  const showStatus = (status: EndpointStatus) => {
    element("dot").dataset.status = status;
    element("status").textContent = labels[status];
    element("test").hidden = status !== "connected";
  };

  const endpoint = connectEndpoint({
    pairing,
    role: "phone",
    onEnvelope: (envelope) => streams.receive(envelope),
    onStatus: (status) => {
      showStatus(status);

      if (status !== "connected") {
        streams.dropAll("Lost the connection");
        echo = null;
      }
    },
  });

  showStatus(endpoint.status());

  element<HTMLFormElement>("send").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = element<HTMLInputElement>("message");
    if (!input.value) return;
    echo ??= streams.open("/echo", {
      onMessage: (data) => {
        const item = document.createElement("li");
        item.textContent = `↩ ${data}`;
        element("replies").prepend(item);
      },
      onClose: () => (echo = null),
    });

    echo.send(input.value);
    input.value = "";
  });

  element("forget").addEventListener("click", () => {
    endpoint.close();
    localStorage.removeItem(STORAGE_KEY);
    location.reload();
  });
}
