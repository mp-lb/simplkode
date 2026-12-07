/**
 * The one-line JSON T3's server reads from its bootstrap file descriptor
 * (`DesktopBackendBootstrap` in the contracts).
 */
export const renderBootstrap = (input: {
  port: number;
  home: string;
  dataDir: string;
  token: string;
}) =>
  `${JSON.stringify({
    mode: "desktop",
    noBrowser: true,
    port: input.port,
    simplkodeHome: input.home,
    dataDir: input.dataDir,
    desktopBootstrapToken: input.token,
    // Electron inherits the person's shell environment on every platform
    // simplkode targets, so the server needn't hydrate PATH itself.
    shellEnvironmentPrepared: true,
  })}\n`;
