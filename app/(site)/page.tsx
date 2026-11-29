import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { ParentsView } from '@/components/ParentsView'
import { WelcomeDialog } from '@/components/WelcomeDialog'
import { loadIdeasFor } from '@/components/ideas/load'
import { loadSavedList } from '@/components/saved/load'
import { drawnPicture, pageMetadata, pickPicture } from '@/lib/metadata'
import { sanityFetch } from '@/sanity/client'
import { parentsQuery, welcomeQuery } from '@/sanity/queries'
import type { ParentsData, WelcomePopup } from '@/sanity/types'

// There is no home page. A visitor who has chosen an audience never gets here: middleware.ts redirects them.
// Everyone else gets the Parents page with the welcome pop-up open over it, already open in the HTML.
const load = () => Promise.all([sanityFetch<ParentsData>(parentsQuery), sanityFetch<WelcomePopup>(welcomeQuery)])

export async function generateMetadata(): Promise<Metadata> {
  // The Parents page's title, description and picture; its canonical address is /parents.
  const [{ page }] = await load()
  return pageMetadata({ seo: page?.seo, title: 'For parents', path: '/parents', picture: pickPicture(page?.seo, drawnPicture('parents', page)) })
}

export default async function Welcome() {
  const [[data, popup], savedList, ideas] = await Promise.all([load(), loadSavedList(), loadIdeasFor('parents')])
  // "Show the welcome pop-up" switched off in Studio: `/` is just a way in to the Parents page.
  if (!popup || popup.enabled === false) redirect('/parents')
  return (
    <WelcomeDialog popup={popup}>
      <ParentsView data={data} savedList={savedList} ideas={ideas} />
    </WelcomeDialog>
  )
}
