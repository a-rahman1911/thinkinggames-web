// Round 19, part 6: the one write of the Teachers and Parents SEO title and description. A dry run unless --write.
//
//   node --env-file-if-exists=.env.local scripts/seo/write.mts            dry run: what is there now, what it would set
//   node --env-file-if-exists=.env.local scripts/seo/write.mts --write    the write (after the owner approves the dry run)
//   node scripts/seo/write.mts --fixture=<file>                           the four fields as a file, for the in-memory check
//
// Writes exactly four fields: seo.title and seo.description on `teachersPage` and on `parentsPage`. Nothing else on
// those documents changes (the share picture, if one is ever set, is left alone). Afterwards the text is edited in
// Studio (Teachers page / Parents page → SEO), not here. Run only after the round 19 pull request is merged and
// deployed: before that, an SEO title would still be put into the old " · Thinking Games Initiative" template.
//
// Needs NEXT_PUBLIC_SANITY_PROJECT_ID, NEXT_PUBLIC_SANITY_DATASET and (to write) SANITY_WRITE_TOKEN.

import { writeFileSync } from 'node:fs'
import { createClient } from '@sanity/client'

// The text the owner approved in the design `Search And Share` (brief R19, part 6).
const TEXT = {
  teachersPage: {
    title: 'Free classroom math games for grades K-5 · Thinking Games',
    description:
      'A free guide to puzzles and strategy games that build mathematical thinking in grades K-5, grouped by class moment: warm-ups, early finishers, indoor recess.',
  },
  parentsPage: {
    title: 'Free math and logic games for ages 4-11 · Thinking Games',
    description:
      'A free guide to hand-picked puzzles and strategy games that build mathematical thinking for ages 4-11. Filter by age and thinking skill. Every game is free.',
  },
} as const

const fail = (msg: string): never => {
  console.error(msg)
  process.exit(1)
}

const args = new Map(process.argv.slice(2).map((a): [string, string | undefined] => (a.includes('=') ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a, undefined])))
for (const k of args.keys()) if (!['--write', '--fixture'].includes(k)) fail(`Unknown flag ${k}`)

// The same limits Studio applies (lib/seo.ts): a warning above 60 for the title, at most 160 for the description.
for (const [id, t] of Object.entries(TEXT)) {
  if (t.title.length > 60) fail(`${id}: the title is ${t.title.length} characters (60 at most).`)
  if (t.description.length > 160) fail(`${id}: the description is ${t.description.length} characters (160 at most).`)
}

if (args.has('--fixture')) {
  writeFileSync(args.get('--fixture')!, JSON.stringify(Object.entries(TEXT).map(([_id, t]) => ({ _id, seo: { _type: 'seo', ...t } }))))
  process.exit(0)
}

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
const token = process.env.SANITY_WRITE_TOKEN
const write = args.has('--write')
if (!projectId) fail('NEXT_PUBLIC_SANITY_PROJECT_ID is not set (copy .env.example to .env.local)')
if (write && !token) fail('SANITY_WRITE_TOKEN is not set (needed to write).')

const client = createClient({ projectId, dataset, apiVersion: '2025-01-01', token, useCdn: false, perspective: 'published' })
console.log(`Project ${projectId}, dataset ${dataset}${write ? '' : ' (dry run: nothing is written)'}\n`)

type Doc = { _id: string; _rev: string; seo?: { title?: string; description?: string } | null } | null
const before = await client.fetch<Record<keyof typeof TEXT, Doc>>(`{
  "teachersPage": *[_id == "teachersPage"][0]{ _id, _rev, seo },
  "parentsPage": *[_id == "parentsPage"][0]{ _id, _rev, seo }
}`)

const show = (s?: string) => (s?.trim() ? `"${s}" (${s.length})` : '(empty)')
for (const id of Object.keys(TEXT) as (keyof typeof TEXT)[]) {
  const doc = before[id]
  if (!doc) fail(`There is no ${id} document. Nothing written.`)
  console.log(id)
  console.log(`  seo.title        now:  ${show(doc!.seo?.title)}`)
  console.log(`                   then: ${show(TEXT[id].title)}`)
  console.log(`  seo.description  now:  ${show(doc!.seo?.description)}`)
  console.log(`                   then: ${show(TEXT[id].description)}\n`)
}

if (!write) {
  console.log('Dry run: nothing was written. Run again with --write to write these four fields.')
  process.exit(0)
}

// One transaction. Each patch only applies if the document is still at the revision read above.
const tx = client.transaction()
for (const id of Object.keys(TEXT) as (keyof typeof TEXT)[]) {
  tx.patch(id, (p) =>
    p
      .ifRevisionId(before[id]!._rev)
      .setIfMissing({ seo: { _type: 'seo' } })
      .set({ 'seo.title': TEXT[id].title, 'seo.description': TEXT[id].description }),
  )
}
const result = await tx.commit()
console.log(`Written in transaction ${result.transactionId}.`)

const after = await client.fetch<Record<keyof typeof TEXT, Doc>>(`{
  "teachersPage": *[_id == "teachersPage"][0]{ _id, _rev, seo },
  "parentsPage": *[_id == "parentsPage"][0]{ _id, _rev, seo }
}`)
for (const id of Object.keys(TEXT) as (keyof typeof TEXT)[]) {
  const ok = after[id]?.seo?.title === TEXT[id].title && after[id]?.seo?.description === TEXT[id].description
  console.log(`${id}: ${ok ? 'reads back as written' : 'DOES NOT read back as written'}`)
}
