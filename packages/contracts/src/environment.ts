import * as Schema from "effect/Schema";

import { EnvironmentId, ForwardCompatibleOptional, TrimmedNonEmptyString } from "./baseSchemas.ts";
export const ORCHESTRATION_PROTOCOL_HEADER = "x-simplkode-orchestration-protocol";

const ExecutionEnvironmentPlatformOs = Schema.Literals([
  "darwin",
  "linux",
  "windows",
  "unknown",
]);
type ExecutionEnvironmentPlatformOs = typeof ExecutionEnvironmentPlatformOs.Type;

const ExecutionEnvironmentPlatformArch = Schema.Literals(["arm64", "x64", "other"]);
type ExecutionEnvironmentPlatformArch = typeof ExecutionEnvironmentPlatformArch.Type;

const ENVIRONMENT_MACHINE_KINDS = [
  "server",
  "cloud",
  "linux",
  "desktop",
  "laptop",
  "mac-mini",
  "mac-studio",
] as const;
export const EnvironmentMachineKind = Schema.Literals(ENVIRONMENT_MACHINE_KINDS);
export type EnvironmentMachineKind = typeof EnvironmentMachineKind.Type;

const ExecutionEnvironmentPlatform = Schema.Struct({
  os: ExecutionEnvironmentPlatformOs,
  arch: ExecutionEnvironmentPlatformArch,
  machine: ForwardCompatibleOptional(EnvironmentMachineKind),
});

type ExecutionEnvironmentPlatform = typeof ExecutionEnvironmentPlatform.Type;

export const ExecutionEnvironmentDescriptor = Schema.Struct({
  environmentId: EnvironmentId,
  label: TrimmedNonEmptyString,
  platform: ExecutionEnvironmentPlatform,
  serverVersion: TrimmedNonEmptyString,
});
export type ExecutionEnvironmentDescriptor = typeof ExecutionEnvironmentDescriptor.Type;
