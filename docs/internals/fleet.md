# Fleet

Status: **design, not built yet.** To be checked with Felix before building past stage 1.

Several computers run simplkode, and you can sit at any of them (or a phone) and see and drive the chats on all of them. Today [remote control](remote-control.md) joins one computer to phones. The fleet makes that one case of a general model: any number of computers, any number of devices, one network per person, end-to-end encrypted through our own relay.

The model and UX come from T3 Code (`~/Work/_scratch/t3code`: `docs/internals/05_remote.md`, `06_t3-connect.md`, `09_connection-runtime.md`, `docs/user/remote-access.md`, `packages/client-runtime/src/connection`): one server per machine, clients connect to all of them, and they're added automatically when you sign in. The transport is ours, not theirs: T3 sends traffic through Cloudflare tunnels and trusts its relay, while we keep our relay and encrypt end to end.

## Words

- **Computer:** a machine running simplkode's server, so it can run agents: the desktop app, or a headless `simplkode up`. Never "environment". A future hosted kind is a **cloud computer**.
- **Device:** anything in the fleet with its own keys. Every computer is a device; a phone is a device that runs no agents. The desktop app is one device: its window drives other computers with its computer's identity.
- **Fleet:** your computers and devices, and the trust between them.
- **Keyring:** the fleet's membership: each device's public keys, signed by the device that added it. It's what makes a device "yours".
- **Account:** your MAP Lab account. It's only how devices find each other at the relay (and what the relay rate-limits). It grants nothing on its own.
- **Joining:** a new device entering the fleet, approved from any device already in it.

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

4. **Which computers are yours (the keyring) is separate from login.** Signing out, switching accounts or a refused token refresh stops a device reaching the relay; it doesn't change the keyring. A device signed in to the right account but not in the keyring sees nothing. Account changes never discard cached data of another account silently: they show it as `notAllowed`.
5. **Offline is a normal state.** An offline computer's chats stay in the list from cache, labelled with when it was last seen. You can read them; commands wait or are refused with a clear "offline", never a spinner that doesn't end.
6. **Computers can run different versions.** Each says what it supports (an API version range and named capabilities); devices use what both support and grey out the rest, instead of requiring an exact match.

## Pieces after the change

```
 window / phone page                    relay                      computer (server)
 ───────────────────                    ─────                      ─────────────────
 fleet client                           rooms by account           fleet endpoint
  ├ connection manager: computer A ───┐  routes by device id  ┌──> serves /sessions, /app
  ├ connection manager: computer B ───┼─────────────────────────> (each its own E2E channel)
  └ (this computer: direct socket)    │  presence, keyring    │
                                       └──────── mirror ───────┘
```

- **The server owns the computer's side.** The bridge moves from the desktop's main process into `apps/server`, with the account tokens and the keys, so the desktop app and `simplkode up` are the same thing. Desktop main keeps only the sign-in UI glue.
- **Clients own the connecting side.** The window and the phone page run the same fleet client (one connection manager per computer). The window reaches its own computer over its local socket, as now, and the others through the relay. The phone page has no local computer.
- **The relay stays dumb.** It matches by account, routes by device id and passes sealed messages, reading only their kind.

## Keys and the keyring

Each device makes, once, an Ed25519 signing key and an X25519 key. The private keys never leave it (the server's secrets folder for a computer; the window asks its server for what it needs, so the key stays there; the phone page's local storage, as its pairing secret is today).

The keyring is a small signed log: entries `add` (a device's id, name, kind, public keys) and `remove`, each signed by a device that was a member when it was signed. The first entry is the device that started the fleet. Every device keeps a copy and checks every entry back to the first; a copy is valid however it arrived. Devices exchange their copies when they connect and merge them (union, and a removal wins). The relay keeps a copy per account in memory, as an untrusted mirror, so a device can learn about changes made while it was offline, and a new device can learn that a fleet exists.

**Connecting needs no pairing.** Two members derive their shared secret from their X25519 keys (`DH(mine, theirs)`, through HKDF with both ids), and use it where the existing handshake uses the phone's pairing secret: `start` → `accept` → `confirm`, then `sealed` with ChaCha20-Poly1305. So every pair is encrypted end to end with no N×M pairing, and the handshake is the one we already trust. A computer refuses a `start` from a device that isn't in its keyring.

### Joining

Signing in with the account gets a new device to the relay; joining gets it into the keyring:

1. The new device shows a one-time code (six digits) and announces itself to the account's members: "MacBook Pro wants to join".
2. Every online member shows that request. You type the code into any one of them (a desktop window, a phone, or `simplkode fleet approve` on a computer).
3. They run CPace with that code, as remote control's PIN does today, so a relay that swaps keys learns nothing and gets one guess. The approving device signs an `add` for the new device's keys, sends the keyring, and the new device sees every computer.

The code is shown on the new device because that works for every kind: a headless `simplkode up` prints it, a phone or a new desktop displays it. Codes last ten minutes and allow five tries, like the PIN.

- **The first device** finds no fleet on the relay and starts one, without asking.
- **No member online:** the new device waits, saying so ("Open simplkode on one of your computers to approve this one").
- **Two fleets on one account** (a device started one while the relay had forgotten the other, after a restart): the smaller is offered to join the larger, and joining is just being approved, since a fleet holds no chats.
- **Removing a device** (from any member): a signed `remove`. Computers end its connections and refuse it; it shows `notAllowed`. A removed device that rejoins gets new keys.

### Moving remote control onto it

Remote control is reworked in place, and keeps working at every stage:

- The computer starts a fleet (on first run with the new version) and its existing paired phones keep connecting with their pairing secrets. Once one connects securely, the computer enrols it: the phone makes its keys, sends them over the secure channel, and the computer signs their `add`. No phone re-pairs.
- The PIN in the Remote control popover stays only until stage 7 (joining) lands, for phones that haven't updated; after that a new phone joins like any device.
- The relay keeps its v1 `bridge`/`phone` roles until no old clients are left (as it does for computers from before encryption).

## The relay

- **Rooms of devices:** each account has any number of devices, each connected once by device id (a newer connection of the same device replaces the older, so `replaced` still means "this device is connected elsewhere"). Limits are per account (devices, computers) as `phonesPerUser` is today.
- **Routing:** messages name the device they're for (`to`), and the relay adds who they're from. It reads only `t`, `to` and `from`.
- **Presence:** `{ type: "members", online: [{ device, serves }] }` on join and on every change, replacing `peer`/`left`.
- **Keyring mirror:** a device can publish its keyring copy (opaque bytes with a length limit) and read the account's. Kept in memory, so a relay restart loses it and members re-publish when they connect.
- **Join requests:** forwarded to the account's members as opaque messages, like any other.
- `/v2/connect`; `/v1/connect` keeps today's behaviour during the migration.

## The UI

- **Chat list:** one list across computers. Each chat shows its computer's name when there's more than one computer. An offline computer's chats come from cache, dimmed, with "last seen 2h ago" on its group or row.
- **Computers:** the toolbar's Remote control button becomes a fleet button: this device, every computer with its state and version, devices in the fleet, join requests, and removing a device. Computers can be renamed (stored on the computer; default is the hostname).
- **New chat on which computer?** The composer has a computer picker beside the model picker:
  - default: the computer of the chat you came from, else the last computer you started a chat on, else this computer;
  - repos, models and skills come from the chosen computer, so switching computer re-checks them (a repo that isn't on that computer is called out, not silently dropped);
  - offline or `needsUpdate` computers are listed but not selectable, with why;
  - if the computer goes away while sending, the draft stays as a draft, marked "not started: MacBook offline", to send later or to another computer.
- **Commands in flight:** a reply sent while the computer drops shows "waiting for MacBook" on the message, and is sent again with the same id when it's back (rule 2).
- **Phone:** the same screens, with the list across computers. Joining replaces PIN entry.

Per computer: drafts (a new chat's draft lives on its chosen computer, and moves if you change computer), repos (paths are per machine), pinned tags and settings. Whether pinned tags should be shared across the fleet is an open question below.

## Versions

The descriptor grows into what a computer supports: `{ computerId, name, apiVersion, minApiVersion, capabilities, appVersion, alwaysOn }`. A device talks to a computer when their API ranges overlap, and uses a feature only when the computer lists its capability; otherwise it says which side to update. Once ranges are in, `API_VERSION` bumps become rarer: an incompatible change keeps the older shape served alongside for a while, then raises `minApiVersion`. `alwaysOn` (from T3) is the computer's own measure of its uptime, so the UI doesn't treat a laptop being away as a failure.

## Headless computers

`simplkode up` runs the server and its fleet endpoint without the Electron app, so a machine can take agents driven from elsewhere. It signs in with the device-code flow when there's no browser (otherwise the loopback flow), prints the joining code, and keeps running. `simplkode status` shows the fleet state; `simplkode fleet approve <code>` approves a new device from a computer.

## The fake fleet harness

Every edge case becomes a scenario row, run against the same failures, so new features get tested for free:

- **Pieces:** an in-process relay with fault injection (drop or delay messages, close connections, partition devices from each other, restart and forget state), several throwaway servers (`startDevServer.ts`), and headless fleet clients using the real code.
- **Scenarios:** a table of `{ setup, action, failure at a named moment, expected outcome }`, such as: computer drops right after `start` reaches it but before the answer (expect: one chat, shown when it reconnects); relay restarts mid-join; token refresh refused while a chat streams; computer on an older API version; device removed while connected; laptop offline for a day.
- **Baseline:** the first scenarios are today's remote control (pair, connect, open a chat, computer restarts), so the rework is checked against them at every stage.

It lives with the server's e2e checks (`apps/server/scripts/dev`, `pnpm --filter @mp-lb/simplkode-server e2e`).

## Stages

Each stage ships on its own, with remote control working throughout.

1. **Harness.** The fake fleet with today's remote control as the baseline scenarios.
2. **Command ids end to end.** Client-made command ids and session ids through the sessions interface; pending commands shown as "not started yet" and retried with the same id.
3. **Relay v2.** Device rooms, presence, routing by device id, keyring mirror; v1 kept.
4. **Keyring and identity.** Device keys, the signed log, DH-derived secrets; the bridge moves into the server; existing phones enrolled without re-pairing.
5. **Fleet client.** One connection manager per computer with the explicit states, in a shared package; the phone page uses it for every computer; cached lists with last seen.
6. **Window in the fleet.** The desktop window lists and drives other computers; the computer picker for new chats.
7. **Joining and removing devices.** The join request UX on every device, removal, `notAllowed`.
8. **Version ranges and capabilities.**
9. **`simplkode up`.** The headless computer, device-code sign-in, `simplkode fleet approve`.

## Open questions for Felix

1. **The server owns the account and keys** (moving the bridge out of desktop main), so desktop and headless are identical. OK?
2. **Joining by typing the new device's code on an existing one** (CPace, as the PIN today), rather than comparing two codes and tapping approve. Typing is a little more effort, but safe against a relay that swaps keys. OK?
3. **The relay keeps a mirror of the keyring in memory** (public keys and signatures only). It learns which devices are in the fleet, which it already mostly sees. OK, or keep it purely member to member?
4. **How `simplkode up` is installed:** run the server from the installed desktop app (Electron as Node, so one package), or publish a separate npm package with the server bundled?
5. **Pinned tags and settings:** per computer (simplest, rule 1) or per device?
