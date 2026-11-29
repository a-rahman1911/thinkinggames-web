import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parentsLibrary, teacherMoments, type GameFacts } from './derive.ts'
import { distinctGames, itemList, jsonLd, organization, website } from './structured-data.ts'

type G = GameFacts & { _id: string }
const game = (id: string, over: Partial<G> = {}): G => ({
  _id: id,
  name: id.toUpperCase(),
  url: `https://example.org/${id}`,
  ageFrom: 4,
  ageTo: 11,
  minutes: '10',
  teachers: { show: true },
  parents: { show: true },
  ...over,
})

test('WebSite and Organization: the brief’s names and addresses', () => {
  assert.deepEqual(website(), {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Thinking Games Initiative',
    alternateName: 'Thinking Games',
    url: 'https://thinkinggames.com/',
  })
  assert.deepEqual(organization(), {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'Thinking Games Initiative',
    url: 'https://thinkinggames.com/',
    logo: 'https://thinkinggames.com/brand/logo-horizontal.svg',
  })
})

test('ItemList: the games in page order, positions from 1, name and the game’s own address', () => {
  const list = itemList([game('a'), game('b'), game('c')])
  assert.equal(list['@type'], 'ItemList')
  assert.deepEqual(list.itemListElement, [
    { '@type': 'ListItem', position: 1, name: 'A', url: 'https://example.org/a' },
    { '@type': 'ListItem', position: 2, name: 'B', url: 'https://example.org/b' },
    { '@type': 'ListItem', position: 3, name: 'C', url: 'https://example.org/c' },
  ])
})

test('Teachers: a game in two moments is listed once, at its first place', () => {
  const shared = game('shared')
  const moments = [
    { _id: 'm1', title: 'Warm-ups', games: [game('a'), shared] },
    { _id: 'm2', title: 'Early finishers', games: [shared, game('b')] },
    { _id: 'm3', title: 'Indoor recess', games: [game('c'), shared] },
  ]
  const list = itemList(teacherMoments(moments).flatMap((m) => m.games))
  assert.deepEqual(
    list.itemListElement.map((i) => [i.position, i.name]),
    [
      [1, 'A'],
      [2, 'SHARED'],
      [3, 'B'],
      [4, 'C'],
    ],
  )
  // As many items as the page has distinct games.
  assert.equal(list.itemListElement.length, new Set(moments.flatMap((m) => m.games.map((g) => g._id))).size)
})

test('Teachers: games off the Teachers page or hidden are not listed; overrides give the URL', () => {
  const moments = [
    {
      games: [
        game('a', { teachers: { show: false } }),
        game('b', { hidden: true }),
        game('c', { teachers: { show: true, url: 'https://example.org/c-for-class' } }),
      ],
    },
  ]
  assert.deepEqual(itemList(teacherMoments(moments).flatMap((m) => m.games)).itemListElement, [
    { '@type': 'ListItem', position: 1, name: 'C', url: 'https://example.org/c-for-class' },
  ])
})

test('Parents: the library order (featured first, then A to Z), only games shown to parents', () => {
  const games = [game('zeta'), game('alpha'), game('mid', { parents: { show: true, featured: true } }), game('off', { parents: { show: false } })]
  assert.deepEqual(
    itemList(parentsLibrary(games)).itemListElement.map((i) => i.name),
    ['MID', 'ALPHA', 'ZETA'],
  )
})

test('a game with no address is still listed, without a url', () => {
  assert.deepEqual(itemList([game('a', { url: null })]).itemListElement, [{ '@type': 'ListItem', position: 1, name: 'A' }])
})

test('distinctGames keeps the first of each id, in order', () => {
  assert.deepEqual(
    distinctGames([game('a'), game('b'), game('a'), game('c'), game('b')]).map((g) => g._id),
    ['a', 'b', 'c'],
  )
})

test('the JSON is escaped as on the article page: no "<" left, and it parses back', () => {
  const out = jsonLd({ name: '</script><script>alert(1)</script>' })
  assert.ok(!out.includes('<'))
  assert.deepEqual(JSON.parse(out), { name: '</script><script>alert(1)</script>' })
})
