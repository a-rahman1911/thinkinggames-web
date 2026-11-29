import { jsonLd } from '@/lib/structured-data'

/** One block of structured data (round 19). Not visible. */
export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(data) }} />
}
