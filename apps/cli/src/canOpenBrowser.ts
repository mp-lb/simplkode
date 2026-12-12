/**
 * Whether a browser can open on this machine: not over SSH, and on Linux
 * only with a display.
 */
export const canOpenBrowser = (
  env: NodeJS.ProcessEnv = process.env,
  platform: NodeJS.Platform = process.platform,
) =>
  !env.SSH_CONNECTION &&
  !env.SSH_TTY &&
  (platform !== "linux" || Boolean(env.DISPLAY || env.WAYLAND_DISPLAY));
