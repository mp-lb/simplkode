/**
 * Shared domain types live in `core`. Both the main process and the renderer
 * import from here, so the contract is defined once.
 */
export {
  buildInfoSchema,
  type BuildInfo,
  type DevBuildInfo,
} from "./buildInfoSchema";
export { exchangeBootstrapToken } from "./exchangeBootstrapToken";
export type { RemoteBridge, RemoteState } from "./RemoteState";
