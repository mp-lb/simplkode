import { existsSync } from "node:fs";
import { join } from "node:path";

/**
 * One of the desktop app's folders in `parent` (Documents, or Electron's
 * `appData`), named as `appFolderNames` in packages/core names them (scripts
 * run by Node can't import core's sources). Until the app has started since
 * the rename and moved it, the folder keeps its old name, so that's used when
 * only it exists.
 */
export const appFolder = (
  parent: string,
  build: { readonly dev: boolean; readonly instance?: string | undefined },
) => {
  const instance =
    build.instance && build.instance !== "default"
      ? ` (${build.instance})`
      : "";
  const current = join(
    parent,
    build.dev ? `simplkode dev${instance}` : "simplkode",
  );
  const legacy = join(
    parent,
    build.dev ? `Simplcode Dev${instance}` : "Simplcode",
  );

  return !existsSync(current) && existsSync(legacy) ? legacy : current;
};
