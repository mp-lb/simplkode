import { Upload } from "lucide-react"
import { useRef } from "react"
import { Button } from "@/components/ui/button"

/** Opens the file chooser for a repo export (JSON) to import. */
export function ImportReposButton({
  onFile,
}: {
  onFile: (file: File) => void
}) {
  const input = useRef<HTMLInputElement>(null)

  return (
    <>
      <Button variant="outline" onClick={() => input.current?.click()}>
        <Upload />
        Import
      </Button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) onFile(file)
          event.target.value = ""
        }}
      />
    </>
  )
}
