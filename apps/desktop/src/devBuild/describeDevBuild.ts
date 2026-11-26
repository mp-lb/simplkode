import type { DevBuildInfo } from "@mp-lb/simplcode-core";

const toSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/**
 * Names that keep a dev build apart from the installed app and from dev builds
 * of other Zap instances: app name, window title and desktop/taskbar id.
 */
export const describeDevBuild = ({ instance, branch }: DevBuildInfo) => {
  const isDefault = instance === "default";
  const name = isDefault ? "Simplcode Dev" : `Simplcode Dev (${instance})`;

  return {
    name,
    title: branch ? `${name} · ${branch}` : name,
    appId: isDefault ? "simplcode-dev" : `simplcode-dev-${toSlug(instance)}`,
  };
};
