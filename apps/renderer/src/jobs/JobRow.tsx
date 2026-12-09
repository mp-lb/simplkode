import type { Job } from "@mp-lb/simplkode-app"
import { SidebarMenuButton, SidebarMenuItem } from "@/components/ui/sidebar"
import { jobSummary } from "./jobSummary"
import { JobStatusIcon } from "./JobStatusIcon"

/**
 * A background job in the sidebar's Cleaning up section, shaped like a
 * chat's row: a worktree cleanup goes by its chat's title, and opens the
 * chat, with the job in place of its message box.
 */
export function JobRow({
  job,
  title,
  onOpen,
}: {
  job: Job
  title: string
  onOpen: () => void
}) {
  return (
    <SidebarMenuItem>
      <SidebarMenuButton className="h-12 focus-visible:ring-0" onClick={onOpen}>
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-sm font-medium">{title}</span>
          <span className="truncate text-[13px] text-muted-foreground">
            {jobSummary(job)}
          </span>
        </span>
        <span className="mx-0.5 flex shrink-0 items-center">
          <JobStatusIcon job={job} />
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}
