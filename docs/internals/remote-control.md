# Remote control

Use Simplcode from a phone or another device, without a VPN, Tailscale, port forwarding or an account. A **relay** joins two outgoing WebSockets: one from a **bridge** inside the desktop app, one from the **phone page**. Everything between the two ends is encrypted with a key only they have, so the relay routes messages it can't read.

Status: it works end to end, but only against a relay and phone page you run yourself (see [Testing it](#testing-it)). The desktop app shows nothing until both their addresses are set in the debug dialog. Not built yet:

- **Hosting:** a hosted relay and phone page, probably on Cloud Run via ArcNet.
- **Files over the relay:** images, attachments and uploads (see [What the phone can't do](#what-the-phone-cant-do)).
- **A standalone bridge:** a bridge in the `simplcode` CLI, which needs its own sign-in to the server.

## Pieces

| Where                      | What it is                                                                                                                                                                    |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/remote-protocol` | Pairing links, sealing, envelopes, the shared connection code (`connectEndpoint`, `openStreams`), and `remoteWebSocketConstructor`, for Node and browsers                     |
| `packages/remote-relay`    | The relay: a Node WebSocket server (`ws`)                                                                                                                                     |
| `packages/remote-bridge`   | The bridge (`startBridge`), which runs a pairing against a `RemoteAdapter`, and `simplcodeAdapter`, which connects it to Simplcode's server                                   |
| `apps/renderer/src/phone`  | The phone page: the window's own screens, connected through the bridge (see [The phone page](#the-phone-page))                                                                |
| `apps/desktop/src/remote`  | The bridge inside the desktop app: keeps the addresses and the pairing, runs the bridge, and gives the window `simplcode.remote`                                              |
| `apps/renderer/src/remote` | Settings, Remote control (pair, unpair, QR code, status), shown once both addresses are set. The addresses themselves are in the debug dialog (`debug/RemoteAddressesAction`) |

## In the desktop app

- **What it keeps:** the relay's address, the phone page's address and the pairing, in `remote/remote.json` in the app's settings folder (`~/.config/Simplcode`), readable only by the user, as it holds the key.
- **When the bridge runs:** while both addresses are set and a phone is paired. It reaches the app's own server with the app's sign-in, so it needs no credentials of its own.
- **Changing the relay** drops the pairing: the old one can't reach the new relay, so the user pairs again.
- **What the window gets:** `simplcode.remote` (`RemoteBridge` in `packages/core`): `getState`, `configure`, `pair`, `unpair` and `onState`.

## Pairing

- **The link:** pairing makes a key (32 random bytes) and a link: the phone page's address with `#r=<relay>&k=<key>`. Settings shows the link and its QR code.
- **Where the key travels:** in the link's fragment, which browsers never send to the page's server. The page saves the pairing (local storage) and removes the fragment from the address bar and history. A link opened while the page is already open starts it over.
- **Unpairing, or pairing again,** replaces the key, so a phone paired before can't connect any more.

## Relay

- **Connecting:** ends connect to `/v1/connect?channel=…&role=bridge|phone`.
- **The channel:** derived from the key (`channelOf`: a SHA-256 of it, 22 characters), so the relay learns nothing of the key.
- **What it passes:** binary messages between the two ends of a channel. Its only text messages are its own: `{"type":"peer","present":…}`, sent when the other end comes or goes.
- **A newer connection replaces the older one** for the same role and channel. The older one is closed with `REPLACED_CLOSE_CODE` and stops instead of reconnecting (status `replaced`). Without that, two copies of one end would take turns forever.
- **Limits:** message size, messages per second per connection, connections per address, and a heartbeat that drops dead connections.
- `GET /health` answers `ok`.

## Sealing and streams

- **Sealing:** each message is AES-256-GCM with a random IV. The sender's role is authenticated with it, so one end's messages can't be played back to it as the other's.
- **Why noble, not the browser's crypto:** sealing uses `@noble/ciphers` and `@noble/hashes`, not `crypto.subtle`. The browser only offers `crypto.subtle` on HTTPS pages and `localhost`, and the phone page must also work over plain HTTP on a local network.
- **Streams:** decrypted messages are envelopes that carry streams (`open`, `data`, `close`). The phone opens a stream to a path. The bridge calls its adapter's `open(path)` and passes messages both ways.
- **The Simplcode adapter** opens the server's own WebSockets, `/sessions` and `/app`, and nothing else. It signs in like the window does, with a fresh ticket from the bearer token, and holds messages until the socket opens.
- **The same clients as the window:** `makeSessionsClient` and `makeAppClient` take a `webSocket` constructor. The phone passes `remoteWebSocketConstructor`, a stand-in WebSocket over a stream. So the bridge doesn't understand Simplcode's API, and the phone needs no API of its own.
- **When the other end goes:** every stream ends, and the clients retry once it's back.

## The phone page

The phone page is the renderer itself, built a second time from `apps/renderer/phone.html` (`vite.phone.config.ts`: served at `/` in development, written to `dist-phone/index.html`). So the phone gets the window's chat list, feed, composer, approvals and questions, new chats, labels and unread state, with nothing of its own to keep in step.

- **Connecting:** `src/phone/main.tsx` reads the pairing (`storedPairing`) and connects once, outside React (`connectPhone`). `connectRemoteSessions` makes the window's sessions and app clients over `remoteWebSocketConstructor`, and `SessionsConnectionProvider` shares them as it does in the window (it takes a `connect` function, the window's or the phone's).
- **Layout:** one pane at a time (`PhoneSessionsScreen`): the chat list, then a chat or a new one in its place. Opening a chat adds a history entry, so the phone's back gesture returns to the list. Subagents open in their parent's place (`SessionWithSubagents`' `stacked`). The session header holds back and the connection status, and leaves the labels to the list.
- **Forgetting the computer** is in the list's ⋯ menu.

### What the phone can't do

Only the `/sessions` and `/app` sockets cross the relay, not the server's HTTP, so the phone's connection has no `httpBaseUrl` (it's null). With that:

- images and videos in the feed say they're not available, and sent attachments show without their pictures;
- the composer has no attach button.

Carrying them would take a file stream through the bridge, and limits to go with it.

## Testing it

Run the relay and the phone page on this computer and point the production app at them. Nobody else's app shows any of it.

1. `zap up` starts them with the rest of the default profile (`remote-relay` and `remote-web`). Both listen on the network, so a phone on the same Wi-Fi can reach them. The phone page (`remote-web`) is the renderer's `phone:dev` server, so it hot-reloads renderer changes.
2. In the installed app, open the toolbar's **More** menu, then **Debug**. Under Remote control, enter the relay (`ws://<this computer's address>:<REMOTE_RELAY_PORT>`) and the phone page (`http://<this computer's address>:<REMOTE_WEB_PORT>/`), then save.
3. In **Settings, Remote control**, pair a phone and scan the QR code, or open the link in a browser.

Tests:

- **Unit tests:** `vitest` in each remote package, and `apps/desktop/src/remote/registerRemote.test.ts`, which stubs out Electron.
- **End to end:** `remote-bridge`'s test runs the whole path with an echo adapter. The `remoteControl` e2e scenario (`E2E_SCENARIOS=remoteControl pnpm --filter @mp-lb/simplcode-server e2e`) reaches a real server the way the phone does, with the real clients.
