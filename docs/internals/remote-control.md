# Remote control

Use simplkode from a phone or another device, without a VPN, Tailscale or port forwarding. You sign in with your **MAP Lab account** in the desktop app and on the phone, and that's all: signing in joins the account's [fleet](fleet.md), and a phone is a device in it that runs no agents. A **relay** joins them over outgoing WebSockets and matches them by account, and everything between two devices is **end-to-end encrypted**: the relay can't read it.

The fleet doc describes the model (devices, keys, the device list, computers' states); this one covers what's particular to the phone and the hosted pieces.

Users see it as **Remote kontrol** (with a k, matching the simplkode brand): in the toolbar, onboarding, the phone page and the landing page. Code, docs and logs keep calling it remote control.

Status: deployed on ArcNet, with the relay at `wss://relay.simplkode.com` (Cloud Run) and the phone page at `https://remote.simplkode.com/` (Vercel). Reworked onto the fleet in December 2026 (no PIN, any number of computers). Deploy the desktop app before the phone page: the new page only speaks the fleet's `/v2/connect`.

## Decisions

- **The phone page is the desktop UI.** The renderer is built a second time for phones, and we keep it mobile friendly instead of building a separate web client. Everything the window gains, the phone gets for free, and a web page needs no install, which helps people try it. This stays true once there's a native app.
- **A native app comes later, copied from T3 Code.** A React Native (Expo) app on the same Effect RPC contracts, through the same relay. For any open question about it, look at how T3 Code does it first (`apps/mobile`, `packages/client-runtime`, `infra/relay`).
- **Our own relay, not a tunnel.** T3 Code reaches computers through Cloudflare Tunnel, where Cloudflare can read the traffic. We run our own relay and encrypt end to end, so privacy is something we can sell.
- **The relay knows nothing about simplkode.** It matches a computer and its phones by account and passes messages along, reading only their kind. The protocol, versions and encryption live at the two ends. (It's also the one hosted server, so it answers new chats' [preparation](#preparation) calls too, which have nothing to do with remote control.)
- **MAP Lab accounts, not QR codes or PINs.** You sign in once on each device with the account Forum already uses (its Clerk instance, branded MAP Lab). Signing in is joining: the account is trusted, and new devices are announced on every computer and can be removed (see [Keys and trust](fleet.md#keys-and-trust)).
- **Versions must match exactly, for now.** The phone and each computer compare an API version (see [sessions interface](./sessions-interface.md#versions)) and the page says which side to update, as T3 Code does. Ranges come with the fleet's [versions](fleet.md#versions) stage.
- **One relay instance.** Rooms live in the relay's memory, so Cloud Run runs at most one instance.

## To revisit

- **The native app**, above.
- **Files over the relay:** images, attachments and uploads (see [What the phone can't do](#what-the-phone-cant-do)).
- **A headless computer** (`simplkode up`): a [fleet](fleet.md) stage.
- **More than one relay instance:** would need rooms shared between instances, or routing by account.
- **The phone's device keys are in local storage,** so a script injected into the phone page could read them. A native app should use the device's secure storage.
- **The relay still sees metadata:** who's connected, when, and roughly how much is sent.
- **The relay's `/v1/connect`** (the old bridge and phone page, paired with a PIN) can go once no desktop app from before the fleet is left.
- **Desktop releases** were blocked in December 2026 by GitHub's artifact storage quota, and we installed local builds instead. The release workflow should upload straight to the release, or release less often.

## Pieces

| Where                      | What it is                                                                                                                                                                          |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/account`         | MAP Lab accounts: the issuer and client for each environment, PKCE, the sign-in URL, swapping a code for tokens and refreshing them                                                 |
| `packages/remote-protocol` | Envelopes, relay messages and close codes, the encrypted channel (`src/secure`), and the fleet (`src/fleet`: `joinFleet`, `driveComputers`, `servingSecurity`, `computerWebSocket`) |
| `packages/remote-relay`    | The relay: a Node WebSocket server (`ws`) that verifies account tokens (`jose`)                                                                                                     |
| `packages/remote-bridge`   | A computer's side: `serveDevices` against a `RemoteAdapter`, and `simplkodeAdapter`, which connects it to simplkode's server                                                        |
| `apps/server/src/fleet`    | The account, the device's keys, what it remembers of the fleet, and joining it (`makeFleet`); `/fleet/<computer>/…` for the window                                                  |
| `apps/renderer/src/phone`  | The phone page: the window's own screens, driving the account's computers (see [The phone page](#the-phone-page))                                                                   |
| `apps/renderer/src/fleet`  | What the window and phone share: chats across computers (`fleetConnection`), their cache, and the computers' states                                                                 |
| `apps/renderer/src/remote` | The toolbar's Remote control button and popover                                                                                                                                     |

## MAP Lab accounts

A MAP Lab account is the account every MAP Lab product signs in with (Sign in with MAP Lab). simplkode is a **public OAuth client**: it signs in with PKCE and has no secret. The issuers, the shared rules and every product's clients are in its provider doc: `fm read shared/fssstack/extensions/maplab-sign-in/provider.md --store mp-lb/stackforge`. The signing in itself is the shared `@mp-lb/maplab-accounts` package (in mp-lb/tools): the desktop uses `signInWithLoopback` and `createTokenRefresher`, the phone page `createBrowserAccount`, and the relay `accountTokenVerifier`. There's one simplkode client per issuer:

| Environment | Issuer                                          | Client ID          | Used by                                                       |
| ----------- | ----------------------------------------------- | ------------------ | ------------------------------------------------------------- |
| production  | `https://clerk.forumlabs.net`                   | `yntdHX49mVNRoiKY` | Releases, the hosted phone page and relay                     |
| development | `https://closing-peacock-72.clerk.accounts.dev` | `zygSF6J6AX385ZVu` | Dev builds, `phone:dev`, `MAPLAB_ACCOUNTS=development` relays |

They're in `accountConfigs` (`packages/account`). Their redirect URIs are `http://127.0.0.1/callback` (the desktop, any port) and the phone page's front page: `https://remote.simplkode.com/` in production, `http://localhost/` in development. To sign in to a development phone page from a real phone on your network, add its address (`http://<this computer>:<REMOTE_WEB_PORT>/`) to the development client's redirect URIs.

- **Tokens:** the access token is a JWT for 24 hours, and the refresh token (`offline_access`) keeps you signed in. Refreshing happens five minutes before expiry, one refresh at a time, as refresh tokens rotate. If the issuer refuses a refresh, that device signs out.

## On a computer

The server holds the account, not the desktop app, so the desktop app and a headless computer are the same (`apps/server/src/fleet`).

- **Signing in:** `signInWithLoopback` listens on a random loopback port, opens the sign-in page in the system browser, and swaps the code it comes back with for tokens. The issuer accepts any port on `127.0.0.1`. The window asks for it with the app's `signIn` call.
- **What it keeps,** in the server's secrets folder (`<home>/userdata/secrets`): the tokens (`fleet-account`), the device's id and keys (`fleet-device`, made again on sign-out, so signing in again is a new device), and what it has seen of the fleet (`fleet-memory`: the devices it has seen, to announce new ones, and the removed ones). The desktop app moves a token from before the fleet across once (`moveAccountToServer`).
- **While signed in** it joins the fleet: it serves its `/sessions` and `/app` to the other devices, reaching its own server with a session of its own, and drives the other computers, for the window.
- **Addresses:** releases use the hosted relay and phone page; `SIMPLKODE_RELAY_URL`, `SIMPLKODE_PHONE_URL` and `SIMPLKODE_ACCOUNTS=development` change them (dev desktop builds set them from `SIMPLKODE_REMOTE_RELAY_URL` and `SIMPLKODE_REMOTE_WEB_URL` in `.env.local`).
- **What the window gets:** the app's `fleet` stream (`FleetState`: the account, this device, the relay's status, the other computers with their states, the phones, new devices and the phone page's address) and `signIn`, `signOut`, `retryComputer`, `removeDevice` and `acknowledgeNewDevices`.
- **In the toolbar:** after the machine stats and a divider, a labelled Remote control button with a status dot and a lock (and a dot when a device is new). Its popover signs in, says prominently that it's end-to-end encrypted, lists the fleet's devices (each removable) with new ones called out, and shows the phone page's address and its QR code.

## Relay

Devices connect to `/v2/connect`, described in the fleet doc's [relay](fleet.md#the-relay) section. `/v1/connect`, below, stays for desktop apps from before the fleet.

- **Connecting:** ends connect to `/v1/connect?role=bridge|phone`, then send `{"type":"hello","token":…}` as their first message, within ten seconds. The relay verifies the token against the issuer's published keys, its issuer, its expiry and that it was issued to simplkode's client (`client_id`); otherwise it closes with `unauthorized` (4001), and the end stops instead of retrying.
- **Rooms:** each account has one bridge and any number of phones (up to `phonesPerUser`). A newer bridge replaces the older, which closes with `replaced` (4000) and stops: without that, two computers would take turns forever.
- **Routing:** it carries `SecureMessage`s, and reads only their kind (`t`). A phone's reach the bridge with a `phone` field the relay adds; the bridge's name the phone they're for, and the relay strips it. Phones can't name another phone.
- **Its own messages:** `{"type":"peer","present":…}` tells a phone whether the computer is connected, and the bridge whether any phone is. `{"type":"left","phone":…}` tells the bridge a phone went, so it ends that phone's streams.
- **Limits:** message size, connections per address, phones per account, and a heartbeat that drops dead connections. Messages per second are limited per connection, more for a bridge, which carries every phone's replies. A connection that goes over is slowed down, not dropped, since dropping a bridge would end every phone's streams.
- **Waiting too long:** a connection that waits `waitMs` (20 seconds) for the other side, such as a bridge with no phones, is closed with 1001, and reconnects. After a deploy, Cloud Run keeps old connections on the old instance for up to an hour while new ones reach the new instance; this brings both ends back together on the new one.
- **Logs:** one JSON line when a connection signs in (`joined`) and when it closes (`closed`, with its code, reason, how long it lasted, its messages and how often it was slowed down), and one per [preparation](#preparation) call (`prepared`, with whether it worked and how long it took). On Cloud Run they're in the service's logs.
- **Running it:** `node src/main.ts --port … --host …`; `MAPLAB_ACCOUNTS=development` verifies development accounts instead of production ones. `GET /health` answers `ok`.
- **What it can read:** who's connected to whom, when, and how much they send. Not what: that's end-to-end encrypted (see [End-to-end encryption](#end-to-end-encryption)).

### Preparation

The relay is simplkode's one hosted server, so it also runs new chats' preparation ([the organizer](app.md#the-organizer)), keeping the model's key off people's computers (`src/preparation`).

- **The call:** `POST /v1/prepare` with `{"prompt":…,"schema":…}` answers `{"answer":…}`, the model's JSON held to the schema, or `{"message":…}` with an error status: 400 for a bad body (over 1 MB, or no prompt and schema), 502 when the model fails, 503 when the relay has no key. It gives up after 30 seconds, and stops the model's call if the app hangs up.
- **The model:** Claude Haiku 5.5 on OpenRouter (`openRouterPreparationModel.ts`), with thinking off, output capped, structured output, and the provider with the lowest latency that supports all of that.
- **The key:** `OPENROUTER_API_KEY`, from MAP Lab's standard secrets, which ArcNet gives the relay's service alone (`env` in `.arcnet/arcnet.yaml`). It's shared across projects and has a spending cap. Without it the relay runs as before and refuses preparation.
- **No sign-in:** anyone can call it, so preparation works for everyone. What a caller can do is bounded by the fixed model, the output cap and the key's spending cap. If it's abused, or we grow, it needs a rate limit or the MAP Lab account.

## End-to-end encryption

Only the two devices can read what passes between them. Each device has an X25519 key, made once, and the relay passes its public half around in the device list. Two devices derive their shared secret from their keys (`pairSecretOf`: X25519, then HKDF with both ids), so there's nothing to pair. The code is in `packages/remote-protocol/src/fleet` (`drivingSecurity`, `servingSecurity`) and `src/secure` (the channel).

- **Each connection:** the driving device sends a fresh X25519 key (`start`); the computer answers with its own and a proof (`accept`); the driving device proves itself (`confirm`). Both derive the connection's keys (HKDF-SHA256) from the fresh X25519 result and their shared secret, so only those two get them, and a leaked key doesn't expose other connections. Then every envelope crosses as `sealed`: ChaCha20-Poly1305, a key each way, with counters for nonces. A message that's tampered with, replayed, reordered or dropped fails to decrypt, and ends that connection.
- **Refusals:** a computer refuses a device that was removed, which shows the computer as `notAllowed`; the phone says it was removed and offers to sign out (signing in again makes new keys, and is announced as a new device).
- **Libraries:** noble's `@noble/curves` (X25519), `@noble/ciphers` (ChaCha20-Poly1305) and `@noble/hashes`: audited, pure JavaScript, the same on the phone and the computer.
- **What it doesn't hide:** who's connected, when, and roughly how much traffic, which the relay sees. Anyone who can sign in to the account can add a device, which every computer then announces (see [What end to end still buys](fleet.md#what-end-to-end-still-buys-and-what-it-doesnt)).

## Streams

- **Envelopes** carry streams (`open`, `data`, `close`), inside sealed messages. The driving device opens a stream to a path. The computer (`serveDevices`) calls its adapter's `open(path)` and passes messages both ways, keeping each device's streams apart.
- **The simplkode adapter** opens the server's own WebSockets, `/sessions` and `/app`, and nothing else. It signs in like the window does, with a fresh ticket from the bearer token, and holds messages until the socket opens.
- **The same clients as the window:** `makeSessionsClient` and `makeAppClient` take a `webSocket` constructor. The phone passes `computerWebSocket`, a stand-in WebSocket over a stream to one computer. So the computer's side doesn't understand simplkode's API, and the phone needs no API of its own.
- **Versions:** before the clients connect, the driving device opens a stream to `/descriptor`, which `simplkodeAdapter` answers itself with the computer's `ServerDescriptor`, then closes. The computer is `online` only if `descriptorCheck` says ok; otherwise it's `needsUpdate`, saying which side. It checks again every time the computer reconnects, so updating the computer is enough. See [Versions](sessions-interface.md#versions).
- **No acks:** the server's RPC servers run with `disableClientAcks` (`rpcServerOptions`). By default a stream waits for the client to acknowledge each chunk before sending the next, which over the relay cost a round trip per chunk: opening a chat took tens of seconds.
- **When the other side goes:** every stream ends, and the clients retry once it's back. A client's socket waits up to eight seconds for the computer to be `online` before failing (`computerWebSocket`), so clients don't back off while the phone is still connecting.

## The phone page

The phone page is the renderer itself, built a second time from `apps/renderer/phone.html` (`vite.phone.config.ts`: served at `/` in development, written to `dist-phone/index.html`). So the phone gets the window's chat list, feed, composer, approvals and questions, new chats, labels and unread state, with nothing of its own to keep in step.

- **Signing in:** signed out, the page shows the shared signed-out page (`MapLabSignedOut`, from shad), whose Sign in with MAP Lab button goes to the sign-in page and comes back to `/` with a code. `phoneAccount` (`createBrowserAccount`) swaps it for tokens when the page loads and drops it from the address bar. The tokens stay in local storage (`simplkode-account`), so the page opens signed in next time. A refused refresh signs out and reloads. PKCE uses noble's SHA-256, not `crypto.subtle`, which plain-HTTP pages on a local network don't have.
- **Joining:** signed in, the page joins the fleet with its own keys (`phoneDevice`, in local storage as `simplkode-device`), named by device and browser, such as "iPhone, Safari" (`deviceName`), for the computers' lists.
- **Connecting:** `src/phone/main.tsx` connects once, outside React (`connectPhone`, on `joinFleet` and `driveComputers`). `fleetConnection` gives the window's sessions and app clients, routing each call to the chat's computer and merging the chat lists, and `SessionsConnectionProvider` shares them as it does in the window. An offline computer's chats come from the page's cache.
- **Relay address:** the hosted relay, or in development the one on the same computer as the page (`VITE_REMOTE_RELAY_PORT`).
- **Layout:** one pane at a time (`PhoneSessionsScreen`): the chat list, then a chat or a new one in its place. Opening a chat adds a history entry, so the phone's back gesture returns to the list. Subagents open in their parent's place (`SessionWithSubagents`' `stacked`). The session header holds back and the connection status, and leaves the labels to the list.
- **Until the chat list arrives** it says how far along it is: reaching the relay, finding the account's computers, loading chats, or what failed (no computers yet, all offline, which side to update, or the phone was removed). Once connected, the status shows a lock.
- **Connection details** (in the list's ⋯ menu, and under the loading state) shows the status and the relay's address, with two tabs. **Events** logs what happened on the link: status changes, the computer's version and the round trip to it, and streams opening and closing, with reasons. **Calls** times each call the clients made (`callTracker`, read from the RPC messages on the streams): how long its first answer and the whole call took, and its chunks, acks and size. Copy puts both on the clipboard.
- **Signing out** is in the list's ⋯ menu. It forgets the device's keys, the computers and the cache.

### What the phone can't do

Only the `/sessions` and `/app` sockets cross the relay, not the server's HTTP, so the phone's connection has no `httpBaseUrl` (it's null). With that:

- images and videos in the feed say they're not available, and sent attachments show without their pictures;
- the composer has no attach button.

Carrying them would take a file stream through `serveDevices`, and limits to go with it.

## Testing it

1. `zap up` starts the relay and phone page with the rest of the default profile (`remote-relay` and `remote-web`), with development accounts (`.env.local`). `zap --profile desktop up` runs a dev build of the app, which uses them.
2. In the dev build, open **Remote control** in the toolbar and sign in with a development MAP Lab account.
3. Open the phone page's address (`http://localhost:<REMOTE_WEB_PORT>/`) and sign in with the same account.

Tests:

- **Unit tests:** `vitest` in each remote package and in `packages/account`. `remote-bridge`'s `serveDevices.test.ts` runs the whole path, encryption included, with an echo adapter and stand-in tokens: several computers, going offline and back, removed devices and accounts kept apart.
- **Failures:** the [fake fleet harness](fleet.md#the-fake-fleet-harness) (`pnpm --filter @mp-lb/simplkode-server fleet`) runs real servers through dropped, slow and dead links, relay and server restarts, several computers, and new and removed devices.
- **End to end:** the `remoteControl` e2e scenario (`E2E_SCENARIOS=remoteControl pnpm --filter @mp-lb/simplkode-server e2e`) reaches a real server the way the phone does, with the real clients.
