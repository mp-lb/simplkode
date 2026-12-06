import { modelApis } from "../api/modelApis.ts";

const kinds: ReadonlySet<string> = new Set(modelApis.map((api) => api.id));

/** Whether a driver kind (or a default instance's id) is a quick chat provider's, not an agent's. */
export const isQuickChatDriver = (driverKind: string): boolean =>
  kinds.has(driverKind);
