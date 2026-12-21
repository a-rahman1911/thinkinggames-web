import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  MAX_LINK,
  MAX_MAILTO,
  SHARE_TITLE,
  cleanIds,
  countLabel,
  emailBody,
  emailHref,
  forYou,
  knownIds,
  listUrl,
  mergeIds,
  parseListParam,
  parseStored,
  shareText,
  toggleId,
  type SavedRow,
} from './saved.ts'

test('the stored value is a JSON array of ids; anything else is an empty list', () => {
  assert.deepEqual(parseStored('["game-a","game-b"]'), ['game-a', 'game-b'])
  assert.deepEqual(parseStored(null), [])
  assert.deepEqual(parseStored(''), [])
  assert.deepEqual(parseStored('not json'), [])
  assert.deepEqual(parseStored('{"a":1}'), [])
  assert.deepEqual(parseStored('"game-a"'), [])
})

test('invalid and repeated ids are dropped, order is kept', () => {
  assert.deepEqual(cleanIds(['game-b', 'game-a', 'game-b', 7, null, '', 'has space', '<script>', 'ok_1.x']), ['game-b', 'game-a', 'ok_1.x'])
  assert.deepEqual(cleanIds('game-a'), [])
})

test('a ?list= value is comma-separated and capped at 30', () => {
  assert.deepEqual(parseListParam('game-a,game-b, game-c,,game-a'), ['game-a', 'game-b', 'game-c'])
  assert.deepEqual(parseListParam(null), [])
  assert.deepEqual(parseListParam(''), [])
  const many = Array.from({ length: 40 }, (_, i) => `game-${i}`)
  assert.equal(parseListParam(many.join(',')).length, MAX_LINK)
  assert.equal(MAX_LINK, 30)
})

test('toggle adds at the end and removes', () => {
  assert.deepEqual(toggleId(['a'], 'b'), ['a', 'b'])
  assert.deepEqual(toggleId(['a', 'b'], 'a'), ['b'])
})

test('merge keeps the saved order and adds only what is missing', () => {
  assert.deepEqual(mergeIds(['a', 'b'], ['b', 'c', 'a', 'd']), ['a', 'b', 'c', 'd'])
})

test('ids that match no game are dropped', () => {
  const games = new Set(['a', 'c'])
  assert.deepEqual(knownIds(['a', 'b', 'c'], (id) => games.has(id)), ['a', 'c'])
})

test('counts read naturally', () => {
  assert.equal(countLabel(1), '1 game')
  assert.equal(countLabel(3), '3 games')
  assert.equal(countLabel(1, 'saved game'), '1 saved game')
  assert.equal(countLabel(3, 'saved game'), '3 saved games')
})

test('the link is for the page the visitor is on and holds at most 30 games', () => {
  assert.equal(listUrl('https://thinkinggames.com', 'teachers', ['game-a', 'game-b']), 'https://thinkinggames.com/teachers?list=game-a,game-b')
  assert.equal(listUrl('https://thinkinggames.com/', 'parents', ['game-a']), 'https://thinkinggames.com/parents?list=game-a')
  const many = Array.from({ length: 40 }, (_, i) => `game-${i}`)
  const url = listUrl('https://x.test', 'parents', many)
  assert.equal(parseListParam(new URL(url).searchParams.get('list')).length, 30)
  assert.ok(url.endsWith('game-29'))
})

// Round 25: the share sheet's message and "Email this list".

const DESIGN: SavedRow[] = [
  { _id: 'game-dominoes', name: 'Dominoes', subtitle: 'Match dominoes and outsmart Alma’s family', url: 'https://pbskids.org/dominoes' },
  { _id: 'game-blockbuster-billy', name: 'Blockbuster Billy', subtitle: 'Build equations to clear a path to treasure' },
  { _id: 'game-reboot-rescue', name: 'Reboot Rescue', subtitle: 'Use number puzzles to repair circuits' },
]
const DESIGN_URL = 'https://thinkinggames.com/parents?list=game-dominoes,game-blockbuster-billy,game-reboot-rescue'
const NAMES8 = ['Dominoes', 'Blockbuster Billy', 'Reboot Rescue', 'All Ten', 'Chess', 'Down the Tubes', 'Odd Squad', 'Tangrams']

/** The subject and body a mail program gets from the href. */
function decode(href: string) {
  assert.ok(href.startsWith('mailto:?subject='))
  const [subject, body] = href.slice('mailto:?subject='.length).split('&body=')
  assert.ok(!subject.includes('&') && !body.includes('&'), 'no raw & inside the values')
  return { subject: decodeURIComponent(subject), body: decodeURIComponent(body) }
}

test('the share sheet: a title, and the games in list order', () => {
  assert.equal(SHARE_TITLE, 'Thinking Games list')
  assert.equal(shareText(['Dominoes']), '1 thinking game for you: Dominoes')
  assert.equal(shareText(['Dominoes', 'Blockbuster Billy', 'Reboot Rescue']), '3 thinking games for you: Dominoes, Blockbuster Billy, Reboot Rescue')
  assert.equal(shareText(NAMES8.slice(0, 5)), '5 thinking games for you: Dominoes, Blockbuster Billy, Reboot Rescue, All Ten, Chess')
  assert.equal(shareText(NAMES8), '8 thinking games for you: Dominoes, Blockbuster Billy, Reboot Rescue, All Ten, Chess and 3 more')
})

test('the email subject counts the games', () => {
  assert.equal(forYou(1), '1 thinking game for you')
  assert.equal(forYou(3), '3 thinking games for you')
})

test('the email for the three games in the design', () => {
  const href = emailHref(DESIGN, DESIGN_URL)
  const { subject, body } = decode(href)
  assert.equal(subject, '3 thinking games for you')
  assert.equal(
    body,
    [
      'Here are 3 games I found on Thinking Games:',
      '',
      '• Dominoes: Match dominoes and outsmart Alma’s family',
      '• Blockbuster Billy: Build equations to clear a path to treasure',
      '• Reboot Rescue: Use number puzzles to repair circuits',
      '',
      'See the list and open the games:',
      DESIGN_URL,
    ].join('\r\n'),
  )
  // No game's own address, only the list link.
  assert.ok(!body.includes('pbskids.org'))
  // encodeURIComponent: spaces as %20, line breaks as %0D%0A, the curly apostrophe as UTF-8.
  assert.ok(href.includes('%0D%0A') && !href.includes(' ') && href.includes('Alma%E2%80%99s'))
})

test('one game: its own first line and subject', () => {
  const { subject, body } = decode(emailHref([DESIGN[0]], 'https://thinkinggames.com/teachers?list=game-dominoes'))
  assert.equal(subject, '1 thinking game for you')
  assert.equal(body.split('\r\n')[0], 'Here’s a game I found on Thinking Games:')
  assert.equal(body.split('\r\n')[2], '• Dominoes: Match dominoes and outsmart Alma’s family')
})

test('eight games are all listed while the link is short enough', () => {
  const games = NAMES8.map((name, i) => ({ _id: `g${i}`, name, subtitle: `Subtitle ${i}` }))
  const { subject, body } = decode(emailHref(games, 'https://thinkinggames.com/parents?list=g0,g1,g2,g3,g4,g5,g6,g7'))
  assert.equal(subject, '8 thinking games for you')
  assert.equal(body.split('\r\n').filter((l) => l.startsWith('• ')).length, 8)
  assert.ok(!body.includes('more'))
})

test('a subtitle that is empty or the same as the name is left out', () => {
  const body = emailBody(
    [
      { _id: 'a', name: 'Same', subtitle: 'Same' },
      { _id: 'b', name: 'Spaces', subtitle: '  Spaces ' },
      { _id: 'c', name: 'Blank', subtitle: '   ' },
      { _id: 'd', name: 'None', subtitle: null },
    ],
    'https://x.test/parents?list=a,b,c,d',
  )
  assert.deepEqual(body.split('\r\n').slice(2, 6), ['• Same', '• Spaces', '• Blank', '• None'])
})

test('curly apostrophes and & in names are encoded and come back unchanged', () => {
  const games = [
    { _id: 'a', name: 'Cat & Mouse', subtitle: 'Tom’s “big” day & night' },
    { _id: 'b', name: 'Peg + Cat’s 100 = fun?', subtitle: '#1 at 50%' },
  ]
  const url = 'https://thinkinggames.com/parents?list=a,b'
  const href = emailHref(games, url)
  // Only the one & that separates subject from body is left raw.
  assert.equal(href.split('&').length, 2)
  assert.ok(href.includes('Cat%20%26%20Mouse') && href.includes('Tom%E2%80%99s') && href.includes('%23') && href.includes('%3D'))
  const { body } = decode(href)
  assert.ok(body.includes('• Cat & Mouse: Tom’s “big” day & night'))
  assert.ok(body.includes('• Peg + Cat’s 100 = fun?: #1 at 50%'))
  assert.ok(body.endsWith(url))
  // The list link is encoded too, so its ? = , do not break the mailto: link, and decodes in full.
  assert.ok(href.includes(encodeURIComponent(url)))
})

/** Thirty games with long names and subtitles, as the link holds at most 30. */
const long = (n: number, sub = 'A long subtitle that describes the game in a good few words') =>
  Array.from({ length: n }, (_, i) => ({ _id: `game-number-${i}`, name: `Game with a longish name ${i}`, subtitle: sub }))
const urlFor = (games: SavedRow[]) => listUrl('https://thinkinggames.com', 'teachers', games.map((g) => g._id))

test('over 1,800 characters: the subtitles go first', () => {
  // Twelve games: too long with subtitles, short enough without.
  const games = long(12, 'x'.repeat(120))
  const url = urlFor(games)
  const withSubs = `mailto:?subject=${encodeURIComponent(forYou(12))}&body=${encodeURIComponent(emailBody(games, url))}`
  assert.ok(withSubs.length > MAX_MAILTO, 'the test needs a list that is too long with subtitles')
  const href = emailHref(games, url)
  assert.ok(href.length <= MAX_MAILTO)
  const { body } = decode(href)
  assert.equal(body.split('\r\n').filter((l) => l.startsWith('• ')).length, 12)
  assert.ok(!body.includes('xxx') && !body.includes('more'))
  assert.ok(body.endsWith(url))
})

test('still over 1,800 characters: the first names that fit, then "and N more", and the link in full', () => {
  const games = long(30)
  const url = urlFor(games)
  const href = emailHref(games, url)
  assert.ok(href.length <= MAX_MAILTO, `${href.length} characters`)
  const { subject, body } = decode(href)
  assert.equal(subject, '30 thinking games for you')
  const lines = body.split('\r\n')
  assert.equal(lines[0], 'Here are 30 games I found on Thinking Games:')
  const bullets = lines.filter((l) => l.startsWith('• '))
  assert.ok(bullets.length > 0 && bullets.length < 30)
  // The first games, in order, without subtitles.
  bullets.forEach((l, i) => assert.equal(l, `• Game with a longish name ${i}`))
  assert.equal(lines[2 + bullets.length], `and ${30 - bullets.length} more`)
  assert.equal(lines.at(-1), url)
  assert.equal(parseListParam(new URL(lines.at(-1)!).searchParams.get('list')).length, 30)
  // As many names as fit: one more would go over.
  const oneMore = `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(emailBody(games, url, { subtitles: false, shown: bullets.length + 1 }))}`
  assert.ok(oneMore.length > MAX_MAILTO)
})
