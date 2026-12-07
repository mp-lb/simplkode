/** The CLI's help text. */
export const usage = `Usage: simplcode <command> [options]

Talks to the running Simplcode app.

Commands:
  repos export [--output <file>]             Write every repo as JSON (stdout by default)
  repos import <file> [--dry-run] [--prune]  Merge repos from an export by slug ("-" reads stdin)

Import adds missing repos and updates changed fields. It only deletes repos
the file lacks with --prune. --dry-run lists the changes without making them.

Options:
  --dev           Use the dev build's app (Simplcode Dev)
  --home <dir>    Use the server whose home is <dir> (its userdata folder holds its state)
  -h, --help      Show this help
`;
