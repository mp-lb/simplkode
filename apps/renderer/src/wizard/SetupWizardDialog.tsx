import { useAtom } from "jotai"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog"
import { openDialogAtom } from "../toolbar/openDialogAtom"
import { WizardProgress } from "./WizardProgress"
import { wizardSteps } from "./wizardSteps"

/**
 * Walks through setting simplkode up, one step at a time, filling the
 * window. Each step saves as you go, so closing early keeps what's done.
 */
export function SetupWizardDialog() {
  const [open, setOpen] = useAtom(openDialogAtom)
  const [index, setIndex] = useState(0)
  const step = wizardSteps[index] ?? wizardSteps[0]
  const last = index === wizardSteps.length - 1

  const close = () => {
    setOpen(null)
    setIndex(0)
  }

  return (
    <Dialog
      open={open === "wizard"}
      onOpenChange={(next) => (next ? setOpen("wizard") : close())}
    >
      <DialogContent size="full" className="flex flex-col">
        <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-6 py-6">
          <WizardProgress count={wizardSteps.length} current={index} />
          <div className="flex flex-col gap-1">
            <DialogTitle className="text-lg font-medium">
              {step.title}
            </DialogTitle>
            <DialogDescription>{step.description}</DialogDescription>
          </div>
          <div className="flex-1">
            <step.Content />
          </div>
          <div className="flex justify-between gap-2">
            <Button
              variant="ghost"
              disabled={index === 0}
              onClick={() => setIndex(index - 1)}
            >
              Back
            </Button>
            <Button onClick={() => (last ? close() : setIndex(index + 1))}>
              {last ? "Done" : "Next"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
