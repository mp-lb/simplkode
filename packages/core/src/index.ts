/**
 * Shared domain types live in `core`. Both the main process and the renderer
 * import from here, so the contract is defined once.
 */
export { appFolderNames } from "./appFolderNames";
export { BuildInfo, type DevBuildInfo } from "./BuildInfo";
export { exchangeBootstrapToken } from "./exchangeBootstrapToken";
export type { AccountBridge, AccountState } from "./AccountState";
export type { PairedPhone, RemoteBridge, RemoteState } from "./RemoteState";
