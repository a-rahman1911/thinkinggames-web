import type { Metadata } from 'next'
import { ParentsView } from '@/components/ParentsView'
import { loadIdeasFor } from '@/components/ideas/load'
import { loadSavedList } from '@/components/saved/load'
import { JsonLd } from '@/components/seo/JsonLd'
import { parentsLibrary } from '@/lib/derive'
import { drawnPicture, pageMetadata, pickPicture } from '@/lib/metadata'
import { itemList } from '@/lib/structured-data'
import { sanityFetch } from '@/sanity/client'
import { parentsQuery } from '@/sanity/queries'
import type { ParentsData } from '@/sanity/types'

const load = () => sanityFetch<ParentsData>(parentsQuery)

export async function generateMetadata(): Promise<Metadata> {
  const { page } = await load()
  return pageMetadata({ seo: page?.seo, title: 'For parents', path: '/parents', picture: pickPicture(page?.seo, drawnPicture('parents', page)) })
}

export default async function ParentsPage() {
  const [data, savedList, ideas] = await Promise.all([load(), loadSavedList(), loadIdeasFor('parents')])
  return (
    <>
      <ParentsView data={data} savedList={savedList} ideas={ideas} />
      {/* Round 19: the library's games, in the order the page lists them (lib/structured-data.ts). */}
      <JsonLd data={itemList(parentsLibrary(data.games))} />
    </>
  )
}
