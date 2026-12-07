import type { BuildInfo } from "./BuildInfo";

type FolderBuild =
  | Pick<Extract<BuildInfo, { kind: "release" }>, "kind">
  | Pick<Extract<BuildInfo, { kind: "dev" }>, "kind" | "instance">;

/**
 * The name of the app's folders (its data folder in Documents and Electron's
 * `userData` folder) for a build: `simplkode`, `simplkode dev` or
 * `simplkode dev (<instance>)`. `legacy` is the name from before the rename,
 * which the desktop app moves to `current` once.
 */
export const appFolderNames = (build: FolderBuild) => {
  if (build.kind === "release")
    return { current: "simplkode", legacy: "Simplcode" };

  const instance = build.instance === "default" ? "" : ` (${build.instance})`;

  return {
    current: `simplkode dev${instance}`,
    legacy: `Simplcode Dev${instance}`,
  };
};
