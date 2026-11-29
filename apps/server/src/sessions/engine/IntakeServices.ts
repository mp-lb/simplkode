import type * as FileSystem from "effect/FileSystem";
import type { ServerConfig } from "../../config.ts";
import type * as ThreadLaunchService from "../../orchestration-v2/threads/ThreadLaunchService.ts";
import type * as ThreadManagementService from "../../orchestration-v2/threads/ThreadManagementService.ts";
import type * as DocumentText from "../../provider/DocumentText.ts";
import type * as ServerSettings from "../../serverSettings.ts";

/** What the engine's message intake needs to accept a launch or a command. */
export type IntakeServices =
  | ThreadManagementService.ThreadManagementService
  | ThreadLaunchService.ThreadLaunchService
  | FileSystem.FileSystem
  | ServerConfig
  | ServerSettings.ServerSettingsService
  | DocumentText.DocumentText;
