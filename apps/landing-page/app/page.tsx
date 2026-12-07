import { AnnouncementBar } from "@/components/landing/AnnouncementBar"
import { AppPreview } from "@/components/landing/preview/AppPreview"
import { Hero } from "@/components/landing/Hero"
import { SiteFooter } from "@/components/landing/SiteFooter"
import { SiteHeader } from "@/components/landing/SiteHeader"
import { getDesktopDownloads } from "@/lib/downloads/getDesktopDownloads"

export const revalidate = 300

export default async function Page() {
  const release = await getDesktopDownloads()

  return (
    <div className="flex min-h-svh flex-col overflow-x-clip">
      <AnnouncementBar />
      <SiteHeader />
      <main className="flex-1">
        <Hero release={release} />
        <AppPreview />
      </main>
      <SiteFooter />
    </div>
  )
}
