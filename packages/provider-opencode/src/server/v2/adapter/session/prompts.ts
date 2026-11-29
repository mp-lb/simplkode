import * as NodeURL from "node:url";
import * as Effect from "effect/Effect";
import type * as ProviderAdapter from "@mp-lb/simplcode-provider-core/server/ProviderAdapter";
import type { ChatAttachment } from "@mp-lb/simplcode-contracts";
import {
  isProviderNativeImageAttachment,
  providerMessageTextWithAttachmentPaths,
} from "@mp-lb/simplcode-provider-core/server/attachmentPrompt";
import { INVENTORY_TIMEOUT } from "../constants.ts";
import { skillMentions } from "../turns.ts";
import type { OpenCode2SessionInput } from "../adapterContext.ts";
import type { OpenCode2SessionState } from "./state.ts";
import type { OpenCode2SessionModels } from "./models.ts";

/** A prompt's text, files and skills. */
export const makeOpenCode2SessionPrompts = (
  ctx: OpenCode2SessionInput & OpenCode2SessionState & OpenCode2SessionModels,
) => {
  const { clientCell, connectionCell, fileSystem, host, readModels } = ctx;
  const promptText = Effect.fnUntraced(function* (
    turnInput: ProviderAdapter.ProviderAdapterTurnInput,
  ) {
    return (yield* providerMessageTextWithAttachmentPaths({
      text: turnInput.message.text,
      attachments: turnInput.message.attachments,
      resolveAttachmentPath: host.resolveAttachmentPath,
      resolveExtractedTextPath: host.resolveExtractedTextPath,
    })).trim();
  });

  const promptFiles = Effect.fnUntraced(function* (attachments: ReadonlyArray<ChatAttachment>) {
    const files: Array<{ uri: string; name: string }> = [];
    // An external server may not share Simplcode's attachment directory.
    if (connectionCell.value.external) return files;
    for (const attachment of attachments) {
      if (!isProviderNativeImageAttachment(attachment)) continue;
      const path = host.resolveAttachmentPath(attachment);
      if (path === null) continue;
      // OpenCode rejects the whole prompt if an attached file is missing.
      const exists = yield* fileSystem.exists(path).pipe(Effect.orElseSucceed(() => false));
      if (exists) files.push({ uri: NodeURL.pathToFileURL(path).href, name: attachment.name });
    }
    return files;
  });

  const listSkills = (location: { readonly directory: string }) =>
    clientCell.value.skill.list({ location }).pipe(
      Effect.timeout(INVENTORY_TIMEOUT),
      Effect.map((list) => new Set<string>(list.data.map((skill) => skill.id))),
      Effect.orElseSucceed(() => new Set<string>()),
    );

  // A directory OpenCode is still scanning lists none or some of its skills.
  // OpenCode 2.2.5 answers its model list only once the scan has ended (observed, not documented).
  const skillsMentioned = Effect.fnUntraced(function* (
    location: { readonly directory: string },
    text: string,
  ) {
    const mentions = skillMentions(text);
    if (mentions.length === 0) return [];
    const known = yield* listSkills(location);
    if (mentions.some((name) => !known.has(name))) {
      yield* readModels(location.directory);
      for (const name of yield* listSkills(location)) known.add(name);
    }
    return mentions.filter((name) => known.has(name));
  });
  return { promptText, promptFiles, listSkills, skillsMentioned };
};

export type OpenCode2SessionPrompts = ReturnType<typeof makeOpenCode2SessionPrompts>;
