/**
 * Shared domain types live in `core`. Both the main process and the renderer
 * import from here, so the contract is defined once.
 */
export { BuildInfo, type DevBuildInfo } from "./BuildInfo";
export { exchangeBootstrapToken } from "./exchangeBootstrapToken";
export { linkKind } from "./linkKind";
