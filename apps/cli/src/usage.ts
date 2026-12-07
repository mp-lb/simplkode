/** The CLI's help text. */
export const usage = `Usage: simplkode <command> [options]

Talks to the running simplkode app.

Commands:
  repos export [--output <file>]             Write every repo as JSON (stdout by default)
  repos import <file> [--dry-run] [--prune]  Merge repos from an export by slug ("-" reads stdin)

Import adds missing repos and updates changed fields. It only deletes repos
the file lacks with --prune. --dry-run lists the changes without making them.

Options:
  --dev           Use the dev build's app (simplkode dev)
  --home <dir>    Use the server whose home is <dir> (its userdata folder holds its state)
  -h, --help      Show this help

The old command name, simplcode, still works but is deprecated: use simplkode.
`;
