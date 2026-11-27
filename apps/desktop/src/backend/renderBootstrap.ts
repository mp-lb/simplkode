/**
 * The one-line JSON T3's server reads from its bootstrap file descriptor
 * (`DesktopBackendBootstrap` in the contracts).
 */
export const renderBootstrap = (input: {
  port: number;
  home: string;
  token: string;
}) =>
  `${JSON.stringify({
    mode: "desktop",
    noBrowser: true,
    port: input.port,
    host: "127.0.0.1",
    t3Home: input.home,
    desktopBootstrapToken: input.token,
    // Electron inherits the person's shell environment on every platform
    // Simplcode targets, so the server needn't hydrate PATH itself.
    shellEnvironmentPrepared: true,
    tailscaleServeEnabled: false,
    tailscaleServePort: 443,
  })}\n`;
