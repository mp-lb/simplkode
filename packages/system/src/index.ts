/**
 * This machine: what OS it is, finding and running programs, and opening
 * browsers and terminals, done the right way on each platform. Anything it
 * can't do on this OS fails as `SystemError` `unsupported_platform` rather
 * than guessing.
 */
export { addToPath } from "./addToPath.ts";
export type { CommandEvent } from "./CommandEvent.ts";
export { currentPlatform } from "./currentPlatform.ts";
export { openFolder } from "./openFolder.ts";
export { openTerminal } from "./openTerminal.ts";
export { openUrl } from "./openUrl.ts";
export { perPlatform } from "./perPlatform.ts";
export type { Platform } from "./Platform.ts";
export type { ProgramResult } from "./ProgramResult.ts";
export { runProgram, type RunProgramOptions } from "./runProgram.ts";
export { runShellCommand } from "./runShellCommand.ts";
export { SystemError } from "./SystemError.ts";
