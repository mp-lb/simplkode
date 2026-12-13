import { TrimmedNonEmptyString } from "@mp-lb/simplkode-contracts";

/** Which draft `update_draft` or `delete_draft` acts on. */
export const DraftIdInput = TrimmedNonEmptyString.annotate({
  description:
    "The draft's `draftId` or its short `ref`, both returned by `create_draft`. The app shows the ref on the draft, so the user can name it too. Only drafts this chat created can be changed.",
});
