import { FolderIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { getSessionsBridge } from "./getSessionsBridge"

type FolderPickerProps = {
  folder: string
  onChange: (folder: string) => void
}

export function FolderPicker({ folder, onChange }: FolderPickerProps) {
  const pick = async () => {
    const picked = await getSessionsBridge().pickFolder()
    if (picked) onChange(picked)
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={() => void pick()}
      title="Choose the folder the agent works in"
      className="min-w-0 shrink text-muted-foreground"
    >
      <FolderIcon />
      <span className="truncate font-mono">{folder}</span>
    </Button>
  )
}
