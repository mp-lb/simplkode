/** The CLI's help text. */
export const usage = `Usage: simplkode <command> [options]   (or sk <command>)

Runs simplkode headless, or talks to the running app.

Commands:
  up                                         Run this computer headless (no desktop app), signed in to your fleet
  status                                     Show the account, this computer and the fleet
  login                                      Sign in to MAP Lab, which joins this computer to your fleet
  logout                                     Sign out, which leaves the fleet
  backup create <path> [--include-archived]  Unencrypted ZIP snapshot, skipping archived chats by default
  backup merge <file> [--dry-run]            Add missing chats and report conflicts (local chats win)
  backup restore <file> [--dry-run]          Restore a trusted backup to fresh folders
  repos export [--output <file>]             Write every repo as JSON (stdout by default)
  repos import <file> [--dry-run] [--prune]  Merge repos from an export by slug ("-" reads stdin)
  version                                    Show the CLI's version

Signing in prints a link; when the browser is on another machine (over SSH),
paste back the address the sign-in page lands on.

Import adds missing repos and updates changed fields. It only deletes repos
the file lacks with --prune. --dry-run lists the changes without making them.

Options:
  --dev           Use the dev build's home and data (simplkode dev)
  --home <dir>    Use the server home <dir> (its userdata folder holds its state)
  -h, --help      Show this help
  -v, --version   Show the CLI's version
`;
