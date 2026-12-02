# Remote control

Use Simplcode from a phone or another device, without a VPN, Tailscale, port forwarding or an account. A **relay** joins two outgoing WebSockets: one from a **bridge** beside Simplcode, one from the **phone page**. Everything between the two ends is encrypted with a key only they have, so the relay routes messages it can't read.

Status: the self-contained pieces are built and tested, and run locally only. Not built yet:

- **Simplcode adapter:** the bridge's adapter that connects streams to Simplcode's server. Today the bridge echoes.
- **CLI home:** the bridge's home in the `simplcode` CLI.
- **Phone UI:** the real phone UI.
- **Hosting:** a hosted relay, probably on Cloud Run via ArcNet.

## Pieces

| Package                    | What it is                                                                                                                 |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `packages/remote-protocol` | Pairing links, sealing, envelopes and the shared connection code (`connectEndpoint`, `openStreams`), for Node and browsers |
| `packages/remote-relay`    | The relay: a Node WebSocket server (`ws`)                                                                                  |
| `packages/remote-bridge`   | The bridge: runs a pairing against a `RemoteAdapter`, plus `pair`, `run` and `unpair` commands for local testing           |
| `packages/remote-web`      | The phone page (Vite): pairs from the link, shows the connection, and has an echo test                                     |

## Pairing

- **The link:** `pair` makes a pairing (the relay's address plus 32 random bytes as the key) and shows it as a link and a QR code: the phone page's address with `#r=<relay>&k=<key>`.
- **Where the key travels:** the key is in the fragment, which browsers never send to the page's server. The page saves the pairing (local storage) and removes the fragment from the address bar and history.
- **On the computer:** the bridge keeps the pairing in `~/.config/Simplcode/remote/pairing.json`, readable only by the user. `SIMPLCODE_REMOTE_PAIRING` overrides that path.
- **Unpairing:** `unpair` deletes the file. Pairing again makes a new key, so an old phone can no longer connect.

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
- **Streams:** decrypted messages are envelopes that carry streams (`open`, `data`, `close`). The phone opens a stream to a path, such as `/sessions`. The bridge calls its adapter's `open(path)` and passes messages both ways.
- **Why streams:** the bridge doesn't understand Simplcode's API. The Simplcode adapter will just open the server's own WebSockets (`/sessions`, `/app`), so the phone can use the same clients as the desktop window over a remote transport.
- **When the other end goes:** every stream ends.

## Running it locally

1. Start the relay and the phone page with `zap up` in the `remote` profile. Both listen on the network, so a phone on the same Wi-Fi can reach them.
2. In `packages/remote-bridge`, run `node src/main.ts pair`, then open its link or QR code on the phone. The link uses this computer's network address and the zap ports (`REMOTE_RELAY_PORT`, `REMOTE_WEB_PORT`), or 4790 and 4791.
3. Run `node src/main.ts run`; the phone page shows it's connected, and its test box echoes through the bridge.

Tests: `vitest` in each package. `remote-bridge` runs the whole path: a real relay, a bridge and a phone end.
