import { useAtom, useAtomValue, useSetAtom } from "jotai"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { IntegrationList } from "../../integrations/IntegrationList"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { newChatAtom } from "../../shortcuts/newChatAtom"
import { openDialogAtom } from "../../toolbar/openDialogAtom"
import { useProviders } from "../data/useProviders"
import { hasQuickChatModel } from "./hasQuickChatModel"
import { quickChatRequestedAtom } from "./quickChatRequestedAtom"

/** Keep the current chat or draft in place until the user finishes setup. */
export function QuickChatSetupDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const newChat = useAtomValue(newChatAtom)
  const requestQuickChat = useSetAtom(quickChatRequestedAtom)

  return (
    <Dialog
      open={open === "newQuickChatSetup" || open === "draftQuickChatSetup"}
      onOpenChange={(next) => {
        if (!next) setOpen(null)
      }}
    >
      <DialogContent size="md">
        <Setup
          onContinue={() => {
            setOpen(null)
            if (open === "newQuickChatSetup") newChat?.start()
            requestQuickChat(true)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function Setup({ onContinue }: { onContinue: () => void }) {
  const providers = useProviders()
  const ready = hasQuickChatModel(providers)
  const remote = useSessionsConnection()?.httpBaseUrl === null

  return (
    <>
      <DialogHeader>
        <DialogTitle>Set up quick chats</DialogTitle>
        <DialogDescription>
          {providers === null
            ? "Checking for quick chat models…"
            : ready
              ? "Your quick chat model is ready."
              : remote
                ? "No quick chat model is available. Add an API key under Integrations → Quick chats on your computer."
                : "No quick chat model is available. Add an API key for one of the providers below or check an existing connection."}
        </DialogDescription>
      </DialogHeader>
      {ready ? (
        <DialogFooter>
          <Button onClick={onContinue}>Continue to quick chat</Button>
        </DialogFooter>
      ) : providers && !remote ? (
        <IntegrationList kind="quick_chat" />
      ) : null}
    </>
  )
}
