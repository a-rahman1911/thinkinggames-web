import '../globals.css'
import { Footer } from '@/components/Footer'
import { ConsentBanner } from '@/components/consent/ConsentBanner'
import { loadTracking } from '@/components/consent/load'
import { PreviewBar } from '@/components/ideas/PreviewBar'
import { isPreview } from '@/components/ideas/preview'
import { JsonLd } from '@/components/seo/JsonLd'
import { organization, website } from '@/lib/structured-data'
import { sanityFetch } from '@/sanity/client'
import { settingsQuery } from '@/sanity/queries'
import type { Settings } from '@/sanity/types'

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  // Ideas (round 11): a browser in preview gets a bar on every page. Everyone else gets nothing.
  // Round 14: `tracking` is null while tracking is switched off, and then nothing of it is on the page.
  const [settings, preview, tracking] = await Promise.all([sanityFetch<Settings>(settingsQuery), isPreview(), loadTracking()])
  return (
    <>
      {/* The footer logo's target (round 16): first in the page, so the next Tab after it starts from the top. */}
      <div id="top" tabIndex={-1} />
      {tracking && <ConsentBanner texts={tracking.texts} ads={tracking.ads} setup={tracking.setup} />}
      {preview && <PreviewBar />}
      <div className="page">{children}</div>
      <Footer settings={settings} cookieSettings={!!tracking} />
      {/* Round 19: who the site is, for search engines, on every page. Not visible. */}
      <JsonLd data={website()} />
      <JsonLd data={organization()} />
    </>
  )
}
