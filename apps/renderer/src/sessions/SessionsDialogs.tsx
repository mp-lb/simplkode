import { QuickChatSetupDialog } from "./kind/QuickChatSetupDialog"
import { DeleteArchivedChatsDialog } from "../jobs/DeleteArchivedChatsDialog"
import { LockDialog } from "../locks/LockDialog"
import { CloneReposDialog } from "../repos/clone/CloneReposDialog"
import { SessionInfoDialog } from "./info/SessionInfoDialog"
import { SnoozeDialog } from "./snooze/SnoozeDialog"
import { DeleteTagDialog } from "./tags/DeleteTagDialog"
import { RenameTagDialog } from "./tags/RenameTagDialog"
import { SessionTagsDialog } from "./tags/SessionTagsDialog"

/**
 * The dialogs the sessions screen's menus open. The window and the phone
 * page both render these, so a new one reaches both.
 */
export function SessionsDialogs() {
  return (
    <>
      <QuickChatSetupDialog />
      <SessionTagsDialog />
      <SessionInfoDialog />
      <SnoozeDialog />
      <RenameTagDialog />
      <DeleteTagDialog />
      <DeleteArchivedChatsDialog />
      <CloneReposDialog />
      <LockDialog />
    </>
  )
}
