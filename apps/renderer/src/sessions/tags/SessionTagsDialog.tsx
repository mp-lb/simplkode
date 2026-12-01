import { useAtom } from "jotai"
import { callSessions } from "../../server/callSessions"
import { useSessionsConnection } from "../../server/useSessionsConnection"
import { useSessionLabels } from "../data/useSessionLabels"
import { TagsDialog } from "./TagsDialog"
import { tagEditorAtom } from "./tagEditorAtom"

/** Edits the tags of the session in `tagEditorAtom`, saving each change at once. */
export function SessionTagsDialog() {
  const [id, setId] = useAtom(tagEditorAtom)
  const connection = useSessionsConnection()
  const labels = useSessionLabels()

  return (
    <TagsDialog
      open={id !== null}
      onClose={() => setId(null)}
      tags={(id && labels.get(id)?.tags) || []}
      onChange={(tags) => {
        if (id && connection)
          void callSessions(connection.app.setTags({ id, tags }))
      }}
    />
  )
}
