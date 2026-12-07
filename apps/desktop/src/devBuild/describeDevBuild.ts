import { appFolderNames, type DevBuildInfo } from "@mp-lb/simplkode-core";

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Names that keep a dev build apart from the installed app and from dev builds
 * of other Zap instances: app name, window title and desktop/taskbar id.
 */
export const describeDevBuild = (build: DevBuildInfo) => {
  const { instance, branch } = build;
  const isDefault = instance === "default";
  const name = appFolderNames(build).current;

  return {
    name,
    title: branch ? `${name} · ${branch}` : name,
    appId: isDefault ? "simplkode-dev" : `simplkode-dev-${toSlug(instance)}`,
  };
};
