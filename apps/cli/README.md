# simplkode

The command line for [simplkode](https://simplkode.com). `sk` is the short name for the same command.

- `simplkode up` runs a computer headless, with no desktop app: a server or a spare laptop that takes agents you drive from the desktop app on another computer, or from your phone.
- The other commands work with the simplkode running on this machine, desktop app or headless: sign it in and out, show where it stands, and export or import its repos.

## Install

Needs Node.js 22 or later.

```sh
npm install -g simplkode
```

Or run it once with `npx simplkode up`.

## Run a computer headless

```sh
simplkode up        # runs until Ctrl+C
simplkode login     # sign in with your MAP Lab account, which joins your fleet
simplkode status    # the account, this computer and the other computers
```

Signing in prints a link. If the browser is on another machine (over SSH), open the link there and paste back the address the sign-in page lands on.

`simplkode --help` lists every command.
