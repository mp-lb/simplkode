# Remote control

Use Simplcode from a phone or another device, without a VPN, Tailscale or port forwarding. You sign in with your **MAP Lab account** in the desktop app and on the phone, and turn remote control on in the desktop app. A **relay** joins the two over outgoing WebSockets: a **bridge** inside the desktop app, and the **phone page**. The relay matches them by account.

Status: deployed on ArcNet, with the relay at `wss://relay.simplcode.mp-lb.dev` (Cloud Run) and the phone page at `https://remote.simplcode.mp-lb.dev/` (Vercel). Not built yet:

- **Files over the relay:** images, attachments and uploads (see [What the phone can't do](#what-the-phone-cant-do)).
- **Several computers:** one computer per account for now (a newer one replaces the older).
- **A standalone bridge:** a bridge in the `simplcode` CLI.

## Pieces

| Where                      | What it is                                                                                                                             |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/account`         | MAP Lab accounts: the issuer and client for each environment, PKCE, the sign-in URL, swapping a code for tokens and refreshing them    |
| `packages/remote-protocol` | Envelopes, relay messages and close codes, the shared connection code (`connectEndpoint`, `openStreams`), `remoteWebSocketConstructor` |
| `packages/remote-relay`    | The relay: a Node WebSocket server (`ws`) that verifies account tokens (`jose`)                                                        |
| `packages/remote-bridge`   | The bridge (`startBridge`) against a `RemoteAdapter`, and `simplcodeAdapter`, which connects it to Simplcode's server                  |
| `apps/renderer/src/phone`  | The phone page: the window's own screens, connected through the bridge (see [The phone page](#the-phone-page))                         |
| `apps/desktop/src/account` | The account in the desktop app: browser sign-in, keeping the tokens, `simplcode.account`                                               |
| `apps/desktop/src/remote`  | The bridge in the desktop app: on or off, running it, `simplcode.remote`                                                               |
| `apps/renderer/src/remote` | The toolbar's Remote control button and popover                                                                                        |

## MAP Lab accounts

A MAP Lab account is the Clerk application named MAP Lab, which Forum signs in with too (it was called Forum). Simplcode is a **public OAuth client** on it: it signs in with PKCE and has no secret. There's one client per Clerk instance, both called Simplcode:

| Environment | Issuer                                          | Client ID          | Used by                                                       |
| ----------- | ----------------------------------------------- | ------------------ | ------------------------------------------------------------- |
| production  | `https://clerk.forumlabs.net`                   | `yntdHX49mVNRoiKY` | Releases, the hosted phone page and relay                     |
| development | `https://closing-peacock-72.clerk.accounts.dev` | `zygSF6J6AX385ZVu` | Dev builds, `phone:dev`, `MAPLAB_ACCOUNTS=development` relays |

They're in `accountConfigs`. Their redirect URIs are `http://127.0.0.1/callback` (the desktop, any port) and the phone page's front page: `https://remote.simplcode.mp-lb.dev/` in production, `http://localhost/` in development. To sign in to a development phone page from a real phone on your network, add its address (`http://<this computer>:<REMOTE_WEB_PORT>/`) to the development client's redirect URIs.

- **Tokens:** the access token is a JWT for 24 hours, and the refresh token (`offline_access`) keeps you signed in. Refreshing happens five minutes before expiry, one refresh at a time, as refresh tokens rotate. If the issuer refuses a refresh, that device signs out.
- **New accounts:** the instance makes new accounts set up an organization (Forum's workspaces) before they finish signing in.

## In the desktop app

- **Signing in:** `signInWithBrowser` listens on a random loopback port, opens the sign-in page in the system browser, and swaps the code it comes back with for tokens. The issuer accepts any port on `127.0.0.1`.
- **What it keeps:** the tokens in `account/account.json` in the app's settings folder (`~/.config/Simplcode`), encrypted with the system keychain (`safeStorage`); whether remote control is on in `remote/remote.json`.
- **When the bridge runs:** while remote control is on and the account is signed in. It signs in to the relay with the account, and reaches the app's own server with the app's sign-in.
- **Addresses:** releases use the hosted relay and phone page; dev builds read `SIMPLCODE_REMOTE_RELAY_URL` and `SIMPLCODE_REMOTE_WEB_URL` (`.env.local`).
- **What the window gets:** `simplcode.account` (`AccountBridge`: `getState`, `signIn`, `signOut`, `onState`) and `simplcode.remote` (`RemoteBridge`: `getState`, `setEnabled`, `onState`).
- **In the toolbar:** after the machine stats and a divider, a labelled Remote control button with a status dot. Its popover signs in, turns it on and off, and shows the phone page's address and its QR code, to open it on the phone once; it stays signed in after that.

## Relay

- **Connecting:** ends connect to `/v1/connect?role=bridge|phone`, then send `{"type":"hello","token":…}` as their first message, within ten seconds. The relay verifies the token against the issuer's published keys, its issuer, its expiry and that it was issued to Simplcode's client (`client_id`); otherwise it closes with `unauthorized` (4001), and the end stops instead of retrying.
- **Rooms:** each account has one bridge and any number of phones (up to `phonesPerUser`). A newer bridge replaces the older, which closes with `replaced` (4000) and stops: without that, two computers would take turns forever.
- **Routing:** a phone's envelopes reach the bridge with a `phone` field the relay adds; the bridge's envelopes name the phone they're for, and the relay strips it. Phones can't name another phone.
- **Its own messages:** `{"type":"peer","present":…}` tells a phone whether the computer is connected, and the bridge whether any phone is. `{"type":"left","phone":…}` tells the bridge a phone went, so it ends that phone's streams.
- **Limits:** message size, connections per address, phones per account, and a heartbeat that drops dead connections. Messages per second are limited per connection, more for a bridge, which carries every phone's replies. A connection that goes over is slowed down, not dropped, since dropping a bridge would end every phone's streams.
- **Waiting too long:** a connection that waits `waitMs` (20 seconds) for the other side, such as a bridge with no phones, is closed with 1001, and reconnects. After a deploy, Cloud Run keeps old connections on the old instance for up to an hour while new ones reach the new instance; this brings both ends back together on the new one.
- **Logs:** one JSON line when a connection signs in (`joined`) and when it closes (`closed`, with its code, reason, how long it lasted, its messages and how often it was slowed down). On Cloud Run they're in the service's logs.
- **Running it:** `node src/main.ts --port … --host …`; `MAPLAB_ACCOUNTS=development` verifies development accounts instead of production ones. `GET /health` answers `ok`.
- **What it can read:** everything, as JSON over TLS. Only the account and the transport protect it; there's no end-to-end encryption.

## Streams

- **Envelopes** carry streams (`open`, `data`, `close`). The phone opens a stream to a path. The bridge calls its adapter's `open(path)` and passes messages both ways, keeping each phone's streams apart.
- **The Simplcode adapter** opens the server's own WebSockets, `/sessions` and `/app`, and nothing else. It signs in like the window does, with a fresh ticket from the bearer token, and holds messages until the socket opens.
- **The same clients as the window:** `makeSessionsClient` and `makeAppClient` take a `webSocket` constructor. The phone passes `remoteWebSocketConstructor`, a stand-in WebSocket over a stream. So the bridge doesn't understand Simplcode's API, and the phone needs no API of its own.
- **Versions:** before the clients connect, the phone opens a stream to `/descriptor`, which `simplcodeAdapter` answers itself with the computer's `ServerDescriptor`, then closes. The phone lets the clients in only if `apiCompatibility` says `compatible`; otherwise it asks to update the computer or reload the page. It checks again every time the computer reconnects, so updating the computer is enough. A computer from before descriptors closes the stream without answering, and counts as version 1. See [Versions](sessions-interface.md#versions).
- **No acks:** the server's RPC servers run with `disableClientAcks` (`rpcServerOptions`). By default a stream waits for the client to acknowledge each chunk before sending the next, which over the relay cost a round trip per chunk: opening a chat took tens of seconds.
- **When the other side goes:** every stream ends, and the clients retry once it's back. A client's socket waits up to eight seconds for the computer before failing (`whenConnected`), so clients don't back off while the phone is still reaching the relay.

## The phone page

The phone page is the renderer itself, built a second time from `apps/renderer/phone.html` (`vite.phone.config.ts`: served at `/` in development, written to `dist-phone/index.html`). So the phone gets the window's chat list, feed, composer, approvals and questions, new chats, labels and unread state, with nothing of its own to keep in step.

- **Signing in:** signed out, the page offers Sign in with MAP Lab (`startSignIn`), which goes to the sign-in page and comes back to `/` with a code. `finishSignIn` swaps it for tokens and drops it from the address bar. The tokens stay in local storage, so the page opens signed in next time. PKCE uses noble's SHA-256, not `crypto.subtle`, which plain-HTTP pages on a local network don't have.
- **Connecting:** `src/phone/main.tsx` connects once, outside React (`connectPhone`). `connectRemoteSessions` makes the window's sessions and app clients over `remoteWebSocketConstructor`, and `SessionsConnectionProvider` shares them as it does in the window.
- **Relay address:** the hosted relay, or in development the one on the same computer as the page (`VITE_REMOTE_RELAY_PORT`).
- **Layout:** one pane at a time (`PhoneSessionsScreen`): the chat list, then a chat or a new one in its place. Opening a chat adds a history entry, so the phone's back gesture returns to the list. Subagents open in their parent's place (`SessionWithSubagents`' `stacked`). The session header holds back and the connection status, and leaves the labels to the list.
- **Until the chat list arrives** it says how far along it is: reaching the relay, waiting for the computer, checking its version, loading chats, or what failed (including which side to update).
- **Connection details** (in the list's ⋯ menu, and under the loading state) shows the status and the relay's address, with two tabs. **Events** logs what happened on the link: status changes, the computer's version and the round trip to it, and streams opening and closing, with reasons. **Calls** times each call the clients made (`callTracker`, read from the RPC messages on the streams): how long its first answer and the whole call took, and its chunks, acks and size. Copy puts both on the clipboard.
- **Signing out** is in the list's ⋯ menu.

### What the phone can't do

Only the `/sessions` and `/app` sockets cross the relay, not the server's HTTP, so the phone's connection has no `httpBaseUrl` (it's null). With that:

- images and videos in the feed say they're not available, and sent attachments show without their pictures;
- the composer has no attach button.

Carrying them would take a file stream through the bridge, and limits to go with it.

## Testing it

1. `zap up` starts the relay and phone page with the rest of the default profile (`remote-relay` and `remote-web`), with development accounts (`.env.local`). `zap --profile desktop up` runs a dev build of the app, which uses them.
2. In the dev build, open **Remote control** in the toolbar, sign in with a development MAP Lab account and turn it on.
3. Open the phone page's address (`http://localhost:<REMOTE_WEB_PORT>/`) and sign in with the same account.

Tests:

- **Unit tests:** `vitest` in each remote package and in `packages/account`, and `apps/desktop/src/remote/registerRemote.test.ts`, which stubs out Electron and the account.
- **End to end:** `remote-bridge`'s test runs the whole path with an echo adapter and stand-in tokens. The `remoteControl` e2e scenario (`E2E_SCENARIOS=remoteControl pnpm --filter @mp-lb/simplcode-server e2e`) reaches a real server the way the phone does, with the real clients.
