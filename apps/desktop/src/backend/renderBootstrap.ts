/**
 * The one-line JSON T3's server reads from its bootstrap file descriptor
 * (`DesktopBackendBootstrap` in the contracts).
 */
export const renderBootstrap = (input: {
  port: number;
  home: string;
  dataDir: string;
  token: string;
  platform: NodeJS.Platform;
}) =>
  `${JSON.stringify({
    mode: "desktop",
    noBrowser: true,
    port: input.port,
    simplkodeHome: input.home,
    dataDir: input.dataDir,
    desktopBootstrapToken: input.token,
    // A Windows app gets the user's full environment from the registry. On
    // macOS and Linux, an app started from the dock or a launcher never reads
    // the shell profile (where installers such as OpenCode's add to PATH), so
    // the server reads PATH from a login shell itself.
    shellEnvironmentPrepared: input.platform === "win32",
  })}\n`;
