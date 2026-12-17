import { AnnouncementBar } from "@/components/landing/AnnouncementBar"
import { AppPreview } from "@/components/landing/preview/AppPreview"
import { AttentionSection } from "@/components/landing/AttentionSection"
import { Hero } from "@/components/landing/Hero"
import { PrivacySection } from "@/components/landing/PrivacySection"
import { ProvidersSection } from "@/components/landing/ProvidersSection"
import { RemoteControlSection } from "@/components/landing/RemoteControlSection"
import { SiteFooter } from "@/components/landing/SiteFooter"
import { SiteHeader } from "@/components/landing/SiteHeader"
import { getDesktopDownloads } from "@mp-lb/desktop-kit/downloads"

export const revalidate = 300

export default async function Page() {
  const release = await getDesktopDownloads("simplkode", {
    fetch: (url, init) => fetch(url, { ...init, next: { revalidate: 300 } }),
  })

  return (
    <div className="flex min-h-svh flex-col overflow-x-clip">
      <AnnouncementBar />
      <SiteHeader />
      <main className="flex-1">
        <Hero release={release} />
        <AppPreview />
        <AttentionSection />
        <ProvidersSection />
        <RemoteControlSection />
        <PrivacySection />
      </main>
      <SiteFooter />
    </div>
  )
}
