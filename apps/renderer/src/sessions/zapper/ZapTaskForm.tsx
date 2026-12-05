import type { ZapperTask } from "@mp-lb/simplcode-app"
import { useState, type FormEvent } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

/** Form to run one Zapper task, with validation for required parameters. */
export function ZapTaskForm({
  task,
  busy,
  onRun,
}: {
  task: ZapperTask
  busy: boolean
  onRun: (params: Record<string, string>) => Promise<void>
}) {
  const params = task.params ?? []

  const [values, setValues] = useState<Record<string, string>>(() =>
    Object.fromEntries(params.map((param) => [param.name, param.default ?? ""]))
  )

  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}

    for (const param of params) {
      if (param.required && (values[param.name] ?? "").trim() === "") {
        nextErrors[param.name] = "Required"
      }
    }

    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    void onRun(values)
  }

  return (
    <form
      className="flex flex-col gap-3 border p-3"
      onSubmit={handleSubmit}
      noValidate
    >
      <div>
        <div className="font-medium">{task.name}</div>
        {task.desc ? (
          <p className="text-muted-foreground">{task.desc}</p>
        ) : null}
      </div>
      {params.map((param) => (
        <div key={param.name} className="flex flex-col gap-1">
          <Label htmlFor={`${task.name}-${param.name}`}>
            {param.name}
            {param.required ? " *" : ""}
          </Label>
          <Input
            id={`${task.name}-${param.name}`}
            value={values[param.name] ?? ""}
            onChange={(event) => {
              const nextValue = event.target.value
              setValues((current) => ({ ...current, [param.name]: nextValue }))

              if (errors[param.name]) {
                setErrors((current) => {
                  const rest = { ...current }
                  delete rest[param.name]
                  return rest
                })
              }
            }}
          />
          {param.desc ? (
            <p className="text-xs text-muted-foreground">{param.desc}</p>
          ) : null}
          {errors[param.name] ? (
            <p role="alert" className="text-xs text-destructive">
              {errors[param.name]}
            </p>
          ) : null}
        </div>
      ))}
      <Button size="xs" type="submit" disabled={busy} className="self-start">
        {busy ? "Running…" : "Run task"}
      </Button>
    </form>
  )
}
