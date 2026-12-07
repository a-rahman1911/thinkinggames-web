// Advertising tags (round 21) in a stand-in browser: what is handed to Google's dataLayer and Meta's fbq, which files
// are asked for, and what happens on Decline and on accepting again. Neither real script runs here (they were checked
// in a real browser: docs/screenshots/round21/evidence.md).
//
// `node --test` runs each test file in its own process, so these stand-ins do not reach the other test files.
// Each test imports lib/ads.ts afresh (a new module, so a new page).

import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'

class Store {
  private m = new Map<string, string>()
  get length() {
    return this.m.size
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v))
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  keys() {
    return [...this.m.keys()].sort()
  }
}

type FakeScript = { async?: boolean; src?: string; onload?: () => void }
const jar = new Map<string, string>()
const scripts: FakeScript[] = []
const doc = {
  get cookie() {
    return [...jar].map(([k, v]) => `${k}=${v}`).join('; ')
  },
  set cookie(line: string) {
    const [pair, ...attrs] = line.split(';')
    const i = pair.indexOf('=')
    const name = pair.slice(0, i).trim()
    if (attrs.some((a) => a.trim().toLowerCase() === 'max-age=0')) jar.delete(name)
    else jar.set(name, pair.slice(i + 1).trim())
  },
  createElement: (tag: string) => {
    assert.equal(tag, 'script')
    return {} as FakeScript
  },
  head: { appendChild: (s: FakeScript) => void scripts.push(s) },
}
type Win = Record<string, unknown> & { location: { hostname: string; pathname: string; href: string; search: string } }
const win: Win = {
  location: { hostname: 'thinkinggames.com', pathname: '/teachers', href: 'https://thinkinggames.com/teachers', search: '' },
  localStorage: new Store(),
  sessionStorage: new Store(),
}
Object.assign(globalThis, { window: win, document: doc })

const go = (path: string) => {
  win.location.pathname = path.split('?')[0]
  win.location.href = `https://thinkinggames.com${path}`
}

const { cardClicked } = await import('./analytics.ts')
type Ads = typeof import('./ads.ts')
let page = 0
/** lib/ads.ts as on a fresh page load. */
const freshPage = () => import(`./ads.ts?page=${++page}`) as Promise<Ads>

const IDS = {
  googleTagId: 'GTM-M3DNQW3T',
  googleParentConversion: 'AW-18368889206/ParentLabel',
  googleTeacherConversion: 'AW-18368889206/TeacherLabel',
  metaPixelId: '1599321374478691',
}
const pbs = { _id: 'game-down-the-tubes', name: 'Down the Tubes', url: 'https://pbskids.org/games/down-the-tubes', site: null }
const parentCard = cardClicked(pbs, { audience: 'parents', surface: 'library', position: 1 })
const props = { content_name: 'Down the Tubes', content_category: 'PBS KIDS', persona: 'parent' }

type Fbq = { queue: unknown[][]; callMethod?: (...a: unknown[]) => void; disablePushState?: boolean; allowDuplicatePageViews?: boolean }
/** What Google's dataLayer holds, as plain arrays (each entry must be an `arguments` object, as Google's snippet pushes). */
const dataLayer = () =>
  ((win.dataLayer as unknown[]) || []).map((entry) => {
    assert.equal(Object.prototype.toString.call(entry), '[object Arguments]')
    return Array.from(entry as ArrayLike<unknown>)
  })
const fbq = () => win.fbq as Fbq | undefined
const metaQueue = () => fbq()?.queue.map((a) => [...a]) || []
const withoutDates = (calls: unknown[][]) => calls.map((c) => c.map((v) => (v instanceof Date ? 'DATE' : v)))

/** The scripts have run: from now on Google's dataLayer and Meta's fbq are read by them. Calls are recorded here. */
function scriptsRan() {
  const sent = { google: [] as unknown[][], meta: [] as unknown[][] }
  const layer = (win.dataLayer as unknown[]) || []
  layer.splice(0)
  layer.push = (...entries: unknown[]) => {
    for (const e of entries) sent.google.push(Array.from(e as ArrayLike<unknown>))
    return 0
  }
  const f = fbq()
  if (f) {
    f.queue.splice(0)
    f.callMethod = (...a: unknown[]) => void sent.meta.push(a)
  }
  scripts.forEach((s) => s.onload?.())
  return sent
}

let logs: string[] = []
const realLog = console.log
beforeEach(() => {
  delete win.dataLayer
  delete win.gtag
  delete win.fbq
  delete win._fbq
  scripts.splice(0)
  jar.clear()
  go('/teachers')
  logs = []
  console.log = (...args: unknown[]) => void logs.push(args.map((a) => (typeof a === 'string' ? a : a instanceof Date ? 'DATE' : JSON.stringify(a))).join(' '))
})
afterEach(() => {
  console.log = realLog
})

test('accepted: the Google tag and the Pixel are started once, each file asked for once', async () => {
  const ads = await freshPage()
  ads.startAds('live', IDS)
  assert.deepEqual(withoutDates(dataLayer()), [
    ['consent', 'default', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' }],
    ['js', 'DATE'],
  ])
  assert.deepEqual(metaQueue(), [
    ['set', 'autoConfig', false, '1599321374478691'],
    ['init', '1599321374478691'],
    ['track', 'PageView'],
  ])
  assert.equal(fbq()!.disablePushState, true)
  assert.equal(fbq()!.allowDuplicatePageViews, true)
  assert.deepEqual(
    scripts.map((s) => [s.src, s.async]),
    [
      ['https://www.googletagmanager.com/gtm.js?id=GTM-M3DNQW3T', true],
      ['https://connect.facebook.net/en_US/fbevents.js', true],
    ],
  )
  ads.startAds('live', IDS)
  assert.equal(scripts.length, 2)
  assert.equal(dataLayer().length, 2)
})

test('a game opened: the four calls; any other event: nothing', async () => {
  const ads = await freshPage()
  ads.startAds('live', IDS)
  const sent = scriptsRan()
  ads.adsTrack('filter_applied', { page: 'parents', group: 'Ages', value: '4-5' })
  ads.adsTrack('search_performed', { query: 'math' })
  ads.adsTrack('second_game_opened', parentCard)
  assert.deepEqual(sent, { google: [], meta: [] })
  ads.adsTrack('card_clicked', parentCard)
  assert.deepEqual(sent.meta, [
    ['track', 'ViewContent', props],
    ['trackCustom', 'GameOpenedParent', props],
  ])
  assert.deepEqual(sent.google, [
    ['event', 'game_opened_parent', props],
    ['event', 'conversion', { send_to: 'AW-18368889206/ParentLabel', ...props }],
  ])
})

test('pages: a move to another page is counted once on each; the same page, a query change and the pop-up\'s / → /parents are not', async () => {
  go('/')
  const ads = await freshPage()
  ads.startAds('live', IDS)
  const sent = scriptsRan()
  ads.adsPageShown()
  go('/parents?utm_source=x')
  ads.adsPageShown()
  go('/parents')
  ads.adsPageShown()
  assert.deepEqual(sent, { google: [], meta: [] })
  go('/teachers')
  ads.adsPageShown()
  ads.adsPageShown()
  assert.deepEqual(sent.google, [['event', 'page_view', { page_location: 'https://thinkinggames.com/teachers' }]])
  assert.deepEqual(sent.meta, [['track', 'PageView']])
  go('/parents')
  ads.adsPageShown()
  assert.equal(sent.google.length, 2)
  assert.equal(sent.meta.length, 2)
})

test('declined after the scripts ran: consent withdrawn on both, nothing more is sent; accepted again: granted, no second download', async () => {
  const ads = await freshPage()
  ads.startAds('live', IDS)
  const sent = scriptsRan()
  ads.stopAds()
  assert.deepEqual(sent.google, [['consent', 'update', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }]])
  assert.deepEqual(sent.meta, [['consent', 'revoke']])
  ads.adsTrack('card_clicked', parentCard)
  go('/parents')
  ads.adsPageShown()
  assert.equal(sent.google.length + sent.meta.length, 2)
  // Accepted again on /parents: switched back on, and the page it missed is counted.
  ads.startAds('live', IDS)
  assert.deepEqual(sent.google.slice(1), [
    ['consent', 'update', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' }],
    ['event', 'page_view', { page_location: 'https://thinkinggames.com/parents' }],
  ])
  assert.deepEqual(sent.meta.slice(1), [
    ['consent', 'grant'],
    ['track', 'PageView'],
  ])
  assert.equal(scripts.length, 2)
  ads.adsTrack('card_clicked', parentCard)
  assert.equal(sent.meta.at(-1)![1], 'GameOpenedParent')
})

test('declined before the scripts ran: their queued calls are taken back, so they never start; accepted again: started afresh', async () => {
  const ads = await freshPage()
  ads.startAds('live', IDS)
  ads.stopAds()
  assert.deepEqual(dataLayer(), [])
  assert.deepEqual(metaQueue(), [])
  ads.startAds('live', IDS)
  assert.deepEqual(withoutDates(dataLayer()).map((c) => c[0]), ['consent', 'js'])
  assert.deepEqual(metaQueue().map((c) => c[1]), ['autoConfig', '1599321374478691', 'PageView'])
  assert.equal(scripts.length, 2)
})

test('both IDs empty: nothing at all (no dataLayer, no fbq, no file)', async () => {
  const ads = await freshPage()
  ads.startAds('live', {})
  ads.startAds('live', { googleParentConversion: IDS.googleParentConversion })
  ads.adsTrack('card_clicked', parentCard)
  ads.adsPageShown()
  ads.stopAds()
  assert.equal(win.dataLayer, undefined)
  assert.equal(win.fbq, undefined)
  assert.equal(scripts.length, 0)
})

test('only the Pixel ID set: no Google tag at all', async () => {
  const ads = await freshPage()
  ads.startAds('live', { metaPixelId: IDS.metaPixelId, googleParentConversion: IDS.googleParentConversion })
  assert.equal(win.dataLayer, undefined)
  assert.deepEqual(
    scripts.map((s) => s.src),
    ['https://connect.facebook.net/en_US/fbevents.js'],
  )
  const sent = scriptsRan()
  ads.adsTrack('card_clicked', parentCard)
  assert.deepEqual(sent.google, [])
  assert.equal(sent.meta.length, 2)
})

test('only the Google tag ID set: no Pixel at all', async () => {
  const ads = await freshPage()
  ads.startAds('live', { googleTagId: 'AW-18368889206' })
  assert.equal(win.fbq, undefined)
  assert.deepEqual(withoutDates(dataLayer()).map((c) => c[0]), ['consent', 'js', 'config'])
  assert.deepEqual(
    scripts.map((s) => s.src),
    ['https://www.googletagmanager.com/gtag/js?id=AW-18368889206'],
  )
})

test('review mode: every call written to the console with the test IDs; nothing loaded, nothing stored', async () => {
  const ads = await freshPage()
  ads.startAds('debug', IDS)
  ads.adsTrack('card_clicked', parentCard)
  go('/parents')
  ads.adsPageShown()
  ads.stopAds()
  assert.equal(scripts.length, 0)
  assert.equal(win.dataLayer, undefined)
  assert.equal(win.fbq, undefined)
  assert.equal(doc.cookie, '')
  const p = JSON.stringify(props)
  assert.deepEqual(logs, [
    '[google] consent default {"ad_storage":"granted","ad_user_data":"granted","ad_personalization":"granted","analytics_storage":"granted"}',
    '[google] js DATE',
    '[google] (review mode: https://www.googletagmanager.com/gtm.js?id=GTM-TEST000 is not loaded)',
    '[meta] fbq.disablePushState = true; fbq.allowDuplicatePageViews = true',
    '[meta] set autoConfig false 000000000000000',
    '[meta] init 000000000000000',
    '[meta] track PageView',
    '[meta] (review mode: https://connect.facebook.net/en_US/fbevents.js is not loaded)',
    `[meta] track ViewContent ${p}`,
    `[meta] trackCustom GameOpenedParent ${p}`,
    `[google] event game_opened_parent ${p}`,
    `[google] event conversion ${JSON.stringify({ send_to: 'AW-000000000/TestParent', ...props })}`,
    '[google] event page_view {"page_location":"https://thinkinggames.com/parents"}',
    '[meta] track PageView',
    '[google] consent update {"ad_storage":"denied","ad_user_data":"denied","ad_personalization":"denied","analytics_storage":"denied"}',
    '[meta] consent revoke',
  ])
  assert.equal(
    logs.some((l) => l.includes(IDS.metaPixelId) || l.includes('GTM-M3DNQW3T') || l.includes('ParentLabel')),
    false,
  )
})

test('through lib/analytics: Decline removes the Google and Meta cookies and stored values, and leaves the site\'s', async () => {
  const analytics = await import('./analytics.ts')
  analytics.startAnalytics('debug', IDS)
  analytics.track('card_clicked', parentCard)
  assert.ok(logs.some((l) => l.startsWith('[meta] trackCustom GameOpenedParent')))
  for (const c of ['_fbp=fb.1.1.2', '_fbc=fb.1.1.abc', '_gcl_au=1.1.1', '_gcl_aw=GCL.1.abc', '_ga=GA1.1.1', '_ga_ABC=GS1', 'tg_consent=declined', 'tg_audience=parents'])
    doc.cookie = `${c}; Path=/`
  for (const k of ['_gcl_ls', 'lastExternalReferrer', 'lastExternalReferrerTime', 'multiFbc', 'tg_saved'])
    (win.localStorage as Store).setItem(k, '1')
  analytics.stopAnalytics()
  assert.equal(doc.cookie, 'tg_consent=declined; tg_audience=parents')
  assert.deepEqual((win.localStorage as Store).keys(), ['tg_saved'])
  assert.ok(logs.includes('[meta] consent revoke'))
})
