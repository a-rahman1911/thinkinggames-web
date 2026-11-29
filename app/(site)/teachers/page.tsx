import type { Metadata } from 'next'
import { TeachersView } from '@/components/TeachersView'
import { loadIdeasFor } from '@/components/ideas/load'
import { loadSavedList } from '@/components/saved/load'
import { JsonLd } from '@/components/seo/JsonLd'
import { teacherMoments } from '@/lib/derive'
import { drawnPicture, pageMetadata, pickPicture } from '@/lib/metadata'
import { itemList } from '@/lib/structured-data'
import { sanityFetch } from '@/sanity/client'
import { teachersQuery } from '@/sanity/queries'
import type { TeachersData } from '@/sanity/types'

const load = () => sanityFetch<TeachersData>(teachersQuery)

export async function generateMetadata(): Promise<Metadata> {
  const { page } = await load()
  return pageMetadata({ seo: page?.seo, title: 'For teachers', path: '/teachers', picture: pickPicture(page?.seo, drawnPicture('teachers', page)) })
}

export default async function TeachersPage() {
  const [data, savedList, ideas] = await Promise.all([load(), loadSavedList(), loadIdeasFor('teachers')])
  // Round 19: the games of every moment, in page order, each once (lib/structured-data.ts).
  const games = teacherMoments(data.moments).flatMap((m) => m.games)
  return (
    <>
      <TeachersView data={data} savedList={savedList} ideas={ideas} />
      <JsonLd data={itemList(games)} />
    </>
  )
}
