## Secrets and variables

ArcNet configuration lives in `.arcnet/arcnet.yaml`. Encrypted secret sources are Forum files in `mp-lb/mp-lb`: shared `/admin/standard-secrets.json.enc` and project `/projects/simplkode/secrets.json.enc`. Non-secret variables come from `/admin/standard-variables.json` and `/projects/simplkode/variables.json`; project values override standard ones.

The repository commits encrypted snapshots in `.arcnet/secrets/` and variable snapshots in `.arcnet/variables/`. GitHub holds only the decryption keys (`ARCNET_STANDARD_SECRETS_KEY`, `ARCNET_PROJECT_SECRETS_KEY`). After a source changes in Forum, refresh snapshots with `pnpm exec arcnet secrets sync` or `pnpm exec arcnet variables sync` and commit them.

Consumers in `.arcnet/arcnet.yaml`: `deploy` (Vercel and Cloudflare tokens for the landing page), `desktop` (macOS signing and notarization) and `desktopRelease` (publishing to `mp-lb/releases`). Validate locally with `pnpm exec arcnet env check --password` and run a command with selected values using `pnpm exec arcnet env run --consumer <name> -- <command>`.

These are deployment and release secrets. Local development needs none: `.env.local` holds committed non-secret defaults and the ignored `.env` holds machine-local overrides. Never commit plaintext secrets or print their values.
