import type { SystemError } from "@mp-lb/simplcode-system";
import { IntegrationFailed } from "./IntegrationFailed.ts";

/** A system failure, said as the integration's own. */
export const fromSystemError = (error: SystemError) =>
  new IntegrationFailed({ message: error.message });
