import { createEnvironmentCatalogAtoms } from "@mp-lb/simplcode-client-runtime/state/connections";

import { connectionAtomRuntime } from "./runtime";

export const environmentCatalog = createEnvironmentCatalogAtoms(connectionAtomRuntime);
