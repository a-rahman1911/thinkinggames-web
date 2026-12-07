// Round 21, part 7: the one write of the Google tag ID and the Meta Pixel ID. A dry run unless --write.
//
//   node --env-file-if-exists=.env.local scripts/ads/write.mts            dry run: what is there now, what it would set
//   node --env-file-if-exists=.env.local scripts/ads/write.mts --write    the write (after the dry run is approved)
//   node scripts/ads/write.mts --fixture=<file>                           the two fields as a file, for the in-memory check
//
// Writes exactly two fields of the `tracking` document ("Tracking and cookie banner"): googleTagId and metaPixelId.
// Nothing else changes: the switch, the banner's texts and the two Google Ads conversion fields are left as they are
// (the owner pastes the conversions' "send to" values in Studio once the conversion actions exist in Google Ads).
// Afterwards the IDs are edited in Studio (Tracking and cookie banner → Advertising tags), not here.
// Run only after the round 21 pull request is merged and deployed: before that, Studio and the site do not know the fields.
//
// Needs NEXT_PUBLIC_SANITY_PROJECT_ID, NEXT_PUBLIC_SANITY_DATASET and (to write) SANITY_WRITE_TOKEN.

import { writeFileSync } from 'node:fs'
import { createClient } from '@sanity/client'
import { AD_ID_SHAPES } from '../../lib/ad-ids.ts'

// The values in brief R21, part 7.
const VALUES = { googleTagId: 'GTM-M3DNQW3T', metaPixelId: '1599321374478691' } as const

const fail = (msg: string): never => {
  console.error(msg)
  process.exit(1)
}

const args = new Map(process.argv.slice(2).map((a): [string, string | undefined] => (a.includes('=') ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a, undefined])))
for (const k of args.keys()) if (!['--write', '--fixture'].includes(k)) fail(`Unknown flag ${k}`)

// The same check Studio makes.
for (const [field, v] of Object.entries(VALUES)) if (!AD_ID_SHAPES[field as keyof typeof VALUES].test(v)) fail(`${field}: "${v}" does not have its shape.`)

if (args.has('--fixture')) {
  writeFileSync(args.get('--fixture')!, JSON.stringify([{ _id: 'tracking', ...VALUES }]))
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

type Doc = {
  _id: string
  _rev: string
  enabled?: boolean
  googleTagId?: string
  googleParentConversion?: string
  googleTeacherConversion?: string
  metaPixelId?: string
} | null
const doc = await client.fetch<Doc>(
  `*[_id == "tracking"][0]{ _id, _rev, enabled, googleTagId, googleParentConversion, googleTeacherConversion, metaPixelId }`,
)
if (!doc) fail('There is no tracking document ("Tracking and cookie banner"). Nothing written.')

const show = (s?: string) => (s?.trim() ? `"${s}"` : '(empty)')
console.log(`tracking (switch ${doc!.enabled === true ? 'on' : 'off'})`)
console.log(`  googleTagId              now:  ${show(doc!.googleTagId)}`)
console.log(`                           then: ${show(VALUES.googleTagId)}`)
console.log(`  metaPixelId              now:  ${show(doc!.metaPixelId)}`)
console.log(`                           then: ${show(VALUES.metaPixelId)}`)
console.log(`  googleParentConversion   ${show(doc!.googleParentConversion)} (not changed)`)
console.log(`  googleTeacherConversion  ${show(doc!.googleTeacherConversion)} (not changed)\n`)

if (!write) {
  console.log('Dry run: nothing was written. Run again with --write to write these two fields.')
  process.exit(0)
}

// Only if the document has not changed since it was read above.
const res = await client.patch('tracking').ifRevisionId(doc!._rev).set(VALUES).commit()
const after = await client.fetch<Doc>(`*[_id == "tracking"][0]{ _id, _rev, googleTagId, metaPixelId }`)
console.log(`Written (revision ${res._rev}). Read back: googleTagId ${show(after?.googleTagId)}, metaPixelId ${show(after?.metaPixelId)}.`)
if (after?.googleTagId !== VALUES.googleTagId || after?.metaPixelId !== VALUES.metaPixelId) fail('The values read back are not the ones written.')
