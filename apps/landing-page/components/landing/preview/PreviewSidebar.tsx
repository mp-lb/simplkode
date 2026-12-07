import { PreviewSidebarItem } from "./PreviewSidebarItem"
import { PreviewSidebarSection } from "./PreviewSidebarSection"

export function PreviewSidebar() {
  return (
    <aside className="hidden w-[241px] shrink-0 flex-col border-r border-border md:flex">
      <div className="flex-1">
        <PreviewSidebarSection title="Needs attention · 1">
          <PreviewSidebarItem
            title="fix flaky e2e tests"
            meta={
              <>
                <span className="text-warning">● waiting for you</span> # ci
              </>
            }
          />
        </PreviewSidebarSection>
        <PreviewSidebarSection title="Pinned · 2">
          <PreviewSidebarItem title="release checklist" meta="# ops" />
          <PreviewSidebarItem title="review open PRs" meta="# review" />
        </PreviewSidebarSection>
        <PreviewSidebarSection title="Working · 2">
          <PreviewSidebarItem
            active
            title="migrate to postgres"
            meta="▢ api # db # plan"
          />
          <PreviewSidebarItem title="api rate limiting" meta="▢ api # perf" />
        </PreviewSidebarSection>
      </div>
      <div className="flex justify-between px-4 py-3 font-mono text-[10px] text-muted-foreground">
        <span>Snoozed 5</span>
        <span>Archived 52</span>
      </div>
    </aside>
  )
}
