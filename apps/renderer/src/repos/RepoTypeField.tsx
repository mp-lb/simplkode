import { RepoType, repoTypeTraits } from "@mp-lb/simplcode-app"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

const items = RepoType.literals.map((type) => ({
  value: type,
  label: repoTypeTraits[type].label,
}))

/** The repo form's choice of type, such as GitHub or a plain folder. */
export function RepoTypeField({
  value,
  onChange,
}: {
  value: RepoType
  onChange: (type: RepoType) => void
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="repo-type">Type</Label>
      <Select
        items={items}
        value={value}
        onValueChange={(next) => onChange(next as RepoType)}
      >
        <SelectTrigger id="repo-type" className="w-full">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
