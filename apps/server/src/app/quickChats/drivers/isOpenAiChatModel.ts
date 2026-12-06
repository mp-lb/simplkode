/**
 * Whether one of OpenAI's models answers chat: its GPT and reasoning
 * models, without the audio, image, speech, search and embedding ones its
 * model list also has.
 */
export const isOpenAiChatModel = (id: string) =>
  /^(gpt-|chatgpt-|o\d)/.test(id) &&
  !/(audio|realtime|transcribe|tts|image|search|embedding|instruct|moderation|codex)/.test(
    id,
  );
