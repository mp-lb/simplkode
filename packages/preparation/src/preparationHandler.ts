import { answerPreparation } from "./answerPreparation.ts";
import { openRouterPreparationModel } from "./openRouterPreparationModel.ts";

/**
 * Preparation as a fetch handler, with the model behind `apiKey` (an
 * OpenRouter key); without one, calls are refused. Each call is logged
 * as one JSON line.
 */
export const preparationHandler = (apiKey: string | undefined) => {
  const model = apiKey ? openRouterPreparationModel(apiKey) : undefined;

  return (request: Request) =>
    answerPreparation(request, model, (event) =>
      console.log(JSON.stringify(event)),
    );
};
