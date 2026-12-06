import { modelApis } from "../api/modelApis.ts";
import { makeQuickChatDriver } from "./makeQuickChatDriver.ts";

/** One driver per quick chat provider (OpenAI, Anthropic, OpenRouter). */
export const quickChatDrivers = modelApis.map(makeQuickChatDriver);
