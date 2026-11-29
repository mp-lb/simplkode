import type { AcpToolCallState } from "../../runtimeModel.ts";
import { textFromUnknown } from "../toolResults.ts";

/** A tool call's output text. */
export const makeAcpSessionToolOutput = () => {
  const toolOutputText = (toolCall: AcpToolCallState): string => {
    if (typeof toolCall.data.rawOutput === "string") {
      return toolCall.data.rawOutput;
    }
    if (
      typeof (toolCall.data.rawOutput as { text?: unknown } | undefined)?.text === "string"
    ) {
      return String((toolCall.data.rawOutput as { text: string }).text);
    }
    return textFromUnknown(toolCall.data.rawOutput) ?? "";
  };

  const setToolOutputText = (toolCall: AcpToolCallState, text: string): AcpToolCallState => ({
    ...toolCall,
    data: {
      ...toolCall.data,
      rawOutput: {
        type: "Text",
        text,
      },
    },
  });

  const appendToolOutputText = (
    toolCall: AcpToolCallState,
    appendOutput: string,
  ): AcpToolCallState => {
    if (appendOutput.length === 0) return toolCall;
    return setToolOutputText(toolCall, `${toolOutputText(toolCall)}${appendOutput}`);
  };

  const isMonitorEndNoticeText = (text: string): boolean =>
    /Monitor\s+["']?[0-9a-f-]{8,}/i.test(text) && /ended/i.test(text);
  return { toolOutputText, setToolOutputText, appendToolOutputText, isMonitorEndNoticeText };
};

export type AcpSessionToolOutput = ReturnType<typeof makeAcpSessionToolOutput>;
