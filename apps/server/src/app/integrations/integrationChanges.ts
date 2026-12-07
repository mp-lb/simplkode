import type { Integration } from "@mp-lb/simplkode-app";
import { ProviderId } from "@mp-lb/simplkode-sessions";
import { currentPlatform } from "@mp-lb/simplkode-system";
import * as Stream from "effect/Stream";
import { integrationDrivers } from "./integrationDrivers.ts";
import type { IntegrationEngine } from "./IntegrationEngine.ts";
import { toIntegration } from "./toIntegration.ts";

/** Every integration and how it stands, now and whenever a provider changes. */
export const integrationChanges = (
  engine: IntegrationEngine,
): Stream.Stream<ReadonlyArray<Integration>> =>
  engine.providerStates.pipe(
    Stream.map((stateOf) =>
      Object.values(integrationDrivers).map((driver) =>
        toIntegration(driver, stateOf(ProviderId.make(driver.id)), currentPlatform()),
      ),
    ),
  );
