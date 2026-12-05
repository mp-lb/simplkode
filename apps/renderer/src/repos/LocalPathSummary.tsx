import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"

/**
 * A new repo's local path, already inspected, with a button to go back and
 * pick another folder.
 */
export function LocalPathSummary({
  localPath,
  onChange,
}: {
  localPath: string
  onChange: (() => void) | undefined
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label>Local path</Label>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate">{localPath}</code>
        {onChange ? (
          <Button type="button" size="xs" variant="outline" onClick={onChange}>
            Change
          </Button>
        ) : null}
      </div>
    </div>
  )
}
