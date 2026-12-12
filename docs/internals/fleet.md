# Fleet

Status: **built.** All ten stages are done: the [harness](#the-fake-fleet-harness), [command ids](sessions-interface.md#command-ids), [relay v2](#the-relay), device keys with the account in the server, the phone and the window driving every computer, new and removed devices, version ranges, `simplkode up` and settings sync. [What's built](#whats-built) says where each piece is, and [Known gaps](#known-gaps) what's still rough. Reviewed with Felix in December 2026: signing in is joining (no codes), and the server owns the account and keys.

Several computers run simplkode, and you can sit at any of them (or a phone) and see and drive the chats on all of them. Today [remote control](remote-control.md) joins one computer to phones. The fleet makes that one case of a general model: any number of computers, any number of devices, one network per person, end-to-end encrypted through our own relay.

The model and UX come from T3 Code (`~/Work/_scratch/t3code`: `docs/internals/05_remote.md`, `06_t3-connect.md`, `09_connection-runtime.md`, `docs/user/remote-access.md`, `packages/client-runtime/src/connection`): one server per machine, clients connect to all of them, and they're added automatically when you sign in. The transport is ours, not theirs: T3 sends traffic through Cloudflare tunnels and trusts its relay, while we keep our relay and encrypt end to end.

## Words

- **Computer:** a machine running simplkode's server, so it can run agents: the desktop app, or a headless `simplkode up`. Never "environment". A future hosted kind is a **cloud computer**.
- **Device:** anything in the fleet with its own keys. Every computer is a device; a phone is a device that runs no agents. The desktop app is one device: its window drives other computers with its computer's identity.
- **Fleet:** every device signed in to your MAP Lab account.
- **Device list:** the fleet's devices and their public keys, which every device keeps a copy of and checks for newcomers.
- **Account:** your MAP Lab account. Signing in is the one switch: it joins the fleet, and turns on everything connected (see [Signing in is everything](#signing-in-is-everything)).

## The rules

Edge cases (a computer going offline as a chat starts, tokens changing mid-session, version skew, laptops that are often offline) are handled by these rules holding everywhere, not by patches. Code that seems to need an exception is a design question, not a local fix.

1. **Every chat belongs to exactly one computer, and that computer is the truth.** Nothing syncs. Other devices show and cache what it says, and never write a cache back. Everything about a chat (its transcript, labels, tags, archive, pins, notes) lives on its computer; it's addressed as `{ computerId, sessionId }`.
2. **Every command carries an id made by the device sending it, and computers ignore repeats.** Retrying is always safe, so the outcome a device shows is "not started yet" or "started", never "unknown". The engine's command receipts already replay repeated command ids; the sessions interface passes the client's id through instead of making one (`newIds.command()` today), and `start` takes a client-made session id, so a retried start returns the same chat.
3. **One connection manager per computer is the only thing that retries.** It owns the computer's state, and the UI only reads it:
   - `connecting`: trying, with jittered capped backoff;
   - `online`: connected, encrypted, versions agree;
   - `offline`: not reachable (with `lastSeen`);
   - `needsUpdate`: versions don't overlap, and which side to update;
   - `notAllowed`: not in the fleet any more, or signed in to another account.

   Opening a socket is a single attempt; clients' sockets wait for `online` (as `whenUsable` does today) rather than running their own loops. Reconnecting never replays a mutation; the command's own retry (rule 2) does.

4. **The account is the fleet, and a token problem is not a membership change.** Signing in joins; signing out (or removing the device) leaves. A refused token refresh or a relay outage only stops the device reaching the relay: its computers go `offline`, not removed, and their cached chats stay. Switching to another account never mixes fleets: the old account's computers show as `notAllowed` until you switch back or forget them.
5. **Offline is a normal state.** An offline computer's chats stay in the list from cache, labelled with when it was last seen. You can read them; commands wait or are refused with a clear "offline", never a spinner that doesn't end.
6. **Computers can run different versions.** Each says what it supports (an API version range and named capabilities); devices use what both support and grey out the rest, instead of requiring an exact match.

## Signing in is everything

simplkode works fully without an account: one computer, its own chats, nothing leaves it. Signing in with a MAP Lab account is the single opt-in, all or nothing, and there's nothing else to set up:

- **Fleet:** this device joins every other device on the account. Its chats appear on them, theirs appear here.
- **Remote control:** a phone is just a device that signs in. No PIN, no turning it on.
- **Settings sync:** your own settings follow you across computers; see [Settings sync](#settings-sync).

Signing out turns all of it off on that device. A computer can still be told not to serve others (for a work machine you only drive from), but that's a setting on top, not a second sign-in.

## Pieces after the change

```
 window / phone page                    relay                      computer (server)
 ───────────────────                    ─────                      ─────────────────
 fleet client                           rooms by account           fleet endpoint
  ├ connection manager: computer A ───┐  routes by device id  ┌──> serves /sessions, /app
  ├ connection manager: computer B ───┼─────────────────────────> (each its own E2E channel)
  └ (this computer: direct socket)    │  presence, keys       │
                                       └──────── mirror ───────┘
```

- **The server owns the computer's side.** The bridge moves from the desktop's main process into `apps/server`, with the account tokens and the keys, so the desktop app and `simplkode up` are the same thing. Desktop main keeps only the sign-in UI glue.
- **Clients own the connecting side.** The window and the phone page run the same fleet client (one connection manager per computer). The window reaches its own computer over its local socket, as now, and the others through the relay. The phone page has no local computer.
- **The relay stays dumb.** It matches by account, routes by device id and passes sealed messages, reading only their kind.

## Keys and trust

Each device makes, once, an Ed25519 signing key and an X25519 key. The private keys never leave it (the server's secrets folder for a computer; the window asks its server for what it needs, so the key stays there; the phone page's local storage, as its pairing secret is today).

**Joining is signing in.** When a device connects to the relay, it registers its public keys under the account. The relay tells every device on the account about every other device and its keys, and that list is the fleet. No codes, no approving.

**Connecting needs no pairing.** Two devices derive their shared secret from their X25519 keys (`DH(mine, theirs)`, through HKDF with both ids), and use it where the existing handshake uses the phone's pairing secret: `start` → `accept` → `confirm`, then `sealed` with ChaCha20-Poly1305. So every pair is encrypted end to end with no pairing, and the handshake is the one we already trust. A computer refuses a `start` from a device that isn't in its device list, or that was removed.

### What end to end still buys, and what it doesn't

Trusting the account means trusting whoever can sign in to it, and the relay that hands out keys. We say so plainly, as T3 Code does with its relay:

- **It still hides everything from the relay's logs, its storage and anyone watching the network.** Messages are sealed between the two devices; a relay that only passes them along, even a compromised one, reads nothing.
- **It doesn't stop a relay that lies about keys, or someone who signs in to your account.** They could add a device of their own. So adding a device is never silent:
  - every device keeps the keys it has seen and shows **"New device: iPhone, Safari, just now"** when one appears, with **Remove** beside it (like a new sign-in email);
  - a device's key never changes under the same id: a changed key is a new device, and is announced as one.

  A relay that injected a device would have to show it to every device you own. That's the trade-off for no codes; an opt-in "approve new devices" setting (T3 has one) can come later if anyone needs more.

### Removing a device

From any device, **Remove** on another device signs it out of the fleet: every computer adds its key to a removed list (kept on each computer and passed between them, so a relay restart can't bring it back), ends its connections and refuses it. The removed device shows `notAllowed` and forgets its keys; signing in again makes new keys and announces it as a new device.

### Moving remote control onto it

Remote control was reworked in place: the phone page is a device in the fleet, and the PIN, the on/off switch, `remote/pairing.json` and the v1 bridge and phone code are gone. A desktop app from before keeps its token (the desktop moves it into the server once, `moveAccountToServer`), so nobody signs in again; a phone that's signed in joins on its next load. The relay keeps its v1 `bridge`/`phone` roles until no desktop app from before is left. Deploy the desktop app before the phone page, since the new page only speaks v2.

## The relay

Built (stage 3): `/v2/connect`, beside `/v1/connect`, which old desktop apps still use. The code is `packages/remote-relay/src/createFleetRooms.ts` and, for devices, `packages/remote-protocol/src/fleet` (`connectDevice`).

- **Hello:** `{ type: "hello", token, device: { id, name, serves, key } }`. `id` is the device's own (made once and kept), `serves` says it's a computer, and `key` its public keys, which the relay passes on without reading.
- **Rooms of devices:** each account has any number of devices by id, up to `devicesPerUser` (50) connected or remembered; the one gone longest is forgotten to make room. A newer connection of the same device replaces the older (`replaced`, 4000), so two copies never take turns.
- **The device list:** `{ type: "devices", devices: [{ id, name, serves, key, online, lastSeen }] }`, sent to every connected device when one joins and whenever any changes. It replaces v1's `peer` and `left`. Devices that went are remembered with when they were last seen, in memory: a restart forgets them until they connect again, and computers keep their own copy, so nothing is lost but the relay's.
- **Routing:** a message names the device it's for in `peer`, and the relay delivers it with `peer` naming the sender. It reads only `t` and `peer`, and drops messages to devices that aren't connected.
- **Waiting:** a device alone on its account is closed after `waitMs` and reconnects, as in v1, to bring devices back together after a deploy.

## The UI

- **Chat list:** one list across computers. Each chat shows its computer's name when there's more than one computer. An offline computer's chats come from cache, dimmed, with "last seen 2h ago" on its group or row.
- **Account and devices:** the toolbar's Remote control button becomes the account button. Signed out, it offers to sign in and says what that turns on. Signed in, it lists this device, every computer with its state and version, and the other devices, each removable, with new devices called out. Computers can be renamed (stored on the computer; default is the hostname).
- **New chat on which computer?** The composer has a computer picker beside the model picker:
  - default: the computer of the chat you came from, else the last computer you started a chat on, else this computer;
  - repos, models and skills come from the chosen computer, so switching computer re-checks them (a repo that isn't on that computer is called out, not silently dropped);
  - offline or `needsUpdate` computers are listed but not selectable, with why;
  - if the computer goes away while sending, the draft stays as a draft, marked "not started: MacBook offline", to send later or to another computer.
- **Commands in flight:** a reply sent while the computer drops shows "waiting for MacBook" on the message, and is sent again with the same id when it's back (rule 2).
- **Phone:** the same screens, with the list across computers. Signing in is all it asks for.

Per computer: drafts (a new chat's draft lives on its chosen computer, and moves if you change computer) and repos (paths are per machine). Your own preferences belong to [settings sync](#settings-sync).

## Settings sync

Built (stage 10). Chats never sync (rule 1), but your own settings are yours, not a computer's, so once signed in they follow you. Settings about you are kept on every computer and passed between them, the newest change winning per setting; settings about a machine (its repos and folders, its providers and integrations, whether it serves others) stay on it.

- **What syncs:** `SyncedSettings` in `packages/app`: the pinned tags and the organizer's instructions so far. Appearance and other window preferences live in the window's local storage and don't yet; a new synced setting is a field there and a line in `makeSyncedSettings`.
- **Stamps:** each computer keeps when each synced setting last changed there (`app_synced_settings`, `makeSyncedSettings.ts` in `apps/server/src/app`). It notices changes however they're made (the window, the phone, renaming a tag) by following the stores, and stamps them now. A setting never changed is left out, so a new computer's defaults never overwrite yours.
- **Passing them on** (`syncSettings.ts`): a computer passes its synced settings to each other computer as it comes online, and to every online one when one changes here (`mergeSyncedSettings`, through the fleet's `whenOnline` and `reachAll`). The other keeps each that's newer than its own, with its stamp, and doesn't pass it on, so nothing echoes; computers converge as they meet. Unknown settings are ignored, so adding one needs no API bump.
- **The window and phone** see them as before, from their home computer.

## Versions

Built (stage 8): the descriptor says what a computer supports, `{ apiVersion, minApiVersion, capabilities, appVersion }`. A device talks to a computer when their API ranges overlap (`apiCompatibility`), and uses a feature only when the computer lists its capability; otherwise the computer is `needsUpdate`, saying which side. Each computer's last known version (`appVersion` and `capabilities`) travels with it to the UI, which shows the release beside an online computer. With ranges, `API_VERSION` bumps become rarer: an incompatible change keeps the older shape served alongside for a while, then raises `MIN_API_VERSION` (see [Versions](sessions-interface.md#versions)).

Left for later: `alwaysOn` (from T3), the computer's own measure of its uptime, so the UI doesn't treat a laptop being away as a failure. The descriptor doesn't repeat the computer's id and name, which the device list already carries.

## Headless computers

Built (stage 9): `simplkode up` runs the server without the Electron app, so a machine can take agents driven from elsewhere, and `simplkode status`, `login` and `logout` show and change where a computer stands (see [the CLI](cli.md#running-a-computer-headless)). MAP Lab accounts have no device-code flow, so a computer without a browser signs in by pasting back the address the sign-in page lands on, which works over SSH with no setup. It ships as the `simplkode` npm package with the server bundled (see [Decided](#decided)); publishing it is still to do.

## The fake fleet harness

Every edge case is a row in one failure table, run against the real relay and real servers with faults injected, so new features get tested against the same failures for free. Built (stage 1):

```sh
pnpm --filter @mp-lb/simplkode-server fleet                        # every row
FLEET_SCENARIOS=relayRestart,serverRestart pnpm --filter @mp-lb/simplkode-server fleet
```

It needs no model: rows drive the app's labels (notes on a session id), which exercises the whole path without running agents. It lives in `apps/server/scripts/fleet`:

- `faultyLink.ts`: a proxy each device connects to instead of the relay. A row can cut its connection (it reconnects), take it offline (refused until back), delay every message, hold messages without closing (a dead socket), or fail right after the nth message of a kind passes (`failAfter`, for awkward moments).
- `faultyRelay.ts`: the real relay behind those links, which can restart and forget everything.
- `startComputer.ts`: a throwaway server (`startDevServer.ts`) signed in to the account (`SIMPLKODE_FLEET_TEST_TOKEN`) and joined to the fleet, which can restart in place. `startPhone.ts`: a phone in the fleet with the window's own sessions and app clients for one computer, as the phone page makes them. A row can add more computers (`addComputer`).
- `fleetScenarios.ts` and `scenarios/`: the table. Each row is a `FleetScenario` (name, description, `run`). `recoversAfter` is the common shape: work, fault, work again.

Remote control was the baseline, and every row passes on the fleet: signing in and driving, another account, either side's connection cut, slow links, a dead socket, a drop just after a call leaves, the computer offline, the relay and the server restarting, retried starts and replies, more computers joining, the relay forgetting devices, a phone and a window driving two computers, new and removed devices, computers on other versions, a headless computer, settings following you, the first call after a reconnect, a reply sent while the computer is offline, and the account's token refused mid-stream. A computer offline for a day, listed from the window's cache, is a renderer test (`followFleetChats.test.ts`), since the cache lives there. What it showed:

- A call made while the link is coming back would fail once, because each client reconnects its own socket on its own schedule, so calls wait for the computer instead, as rule 3 asks: the sessions client retries lost calls with their command ids, and the app client does the same for its set-style calls (`withRetries`), which are safe to repeat.
- A call in flight when a link drops ends (done or failed) rather than hanging, and one that says done really landed.

## What's built

- **Protocol** (`packages/remote-protocol/src/fleet`): `joinFleet` (one relay connection that drives, serves or both), `driveComputers` (one `computerLink` per computer: the explicit states and the only retries), `drivingSecurity` and `servingSecurity` (the handshake with `pairSecretOf`), `computerWebSocket` (a client socket to one computer that waits for it to be online).
- **A computer's side** (`packages/remote-bridge`): `serveDevices`, which serves `/sessions` and `/app` to each allowed device through `simplkodeAdapter`, and can refuse one.
- **The server** (`apps/server/src/fleet`): the account, the device's keys and the fleet memory (see [On a computer](remote-control.md#on-a-computer)); the app's `fleet` stream and calls; `/fleet/<computer>/<path>`, which the window opens to reach another computer through this one.
- **The window and phone** (`apps/renderer/src/fleet`): `fleetConnection` gives the usual sessions and app clients, routing each call to its chat's computer (new chats to the picker's) and merging the chat lists and labels; `followFleetChats` caches other computers' chats so an offline computer's still show, with when it was last seen. `connectWindow` and `connectPhone` set it up for each. The sidebar marks each chat's computer, and the composer has the computer picker.

## Known gaps

- **A new chat's repos and drafts come from the home computer** (this one in the window, the first one reached on the phone), not the one picked. Paths are often the same across machines, so it mostly works; the picker should re-check them, as [The UI](#the-ui) says.
- **Drafts on the phone** come from whichever computer was home first.
- **Commands in flight** wait for their computer and are sent once it's back, but the message doesn't show "waiting for MacBook" yet.
- **The window remembers computers** (for their cached chats) in its local storage; the server only knows the ones the relay lists.

## Stages

Each stage ships on its own, with remote control working throughout.

1. **Harness.** The fake fleet with today's remote control as the baseline scenarios.
2. **Command ids end to end.** Client-made command ids and session ids through the sessions interface; pending commands shown as "not started yet" and retried with the same id.
3. **Relay v2.** Device rooms, the device list with keys, routing by device id; v1 kept.
4. **Device keys.** Keys per device, DH-derived secrets, the removed list; the account and the bridge move into the server; signing in turns everything on; existing phones keep working until they update.
5. **Fleet client.** One connection manager per computer with the explicit states, in a shared package; the phone page uses it for every computer; cached lists with last seen.
6. **Window in the fleet.** The desktop window lists and drives other computers; the computer picker for new chats.
7. **Devices.** New-device notices, removing a device, `notAllowed`, and dropping the PIN once no phone needs it.
8. **Version ranges and capabilities.**
9. **`simplkode up`.** The headless computer, signing in by pasting the sign-in page's address back where there's no browser.
10. **Settings sync.** Pinned tags and the organizer's instructions, newest change winning.

## Decided

- **The server owns the account and keys**, moving the bridge out of desktop main, so the desktop app and `simplkode up` are the same.
- **Signing in is joining:** no codes and no approving. The account is trusted, new devices are announced everywhere and can be removed from any device.
- **Signing in is all or nothing:** fleet, remote control and settings sync come together.
- **`simplkode up` ships as an npm package** (`simplkode`, with the server bundled, run with `npx simplkode up` or installed globally), as T3 Code's `t3` and most developer tools with a headless mode do. The `simplkode` CLI that drives the desktop app becomes the same package.
- **Pinned tags and settings sync** across the fleet (see [Settings sync](#settings-sync)).
