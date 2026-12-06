import { anthropicApi } from "./anthropicApi.ts";
import type { ModelApi } from "./ModelApi.ts";
import { openAiApi } from "./openAiApi.ts";
import { openRouterApi } from "./openRouterApi.ts";

/** Every quick chat provider's model API, in the order the app lists them. */
export const modelApis: ReadonlyArray<ModelApi> = [
  openAiApi,
  anthropicApi,
  openRouterApi,
];
