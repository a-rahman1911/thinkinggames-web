// Round 19: the three share pictures (Teachers, Parents, Site), drawn from the headline and highlight in Studio.
// Server only. app/og/[name]/route.tsx serves them; the rules (sizes, colours, line breaking) are in lib/seo.ts.
//
// Drawn with next/og (Satori), which lays text out in flex boxes and cannot run a highlighted span across a
// line break. So the lines are worked out here, with the same font files and the same measuring library Satori
// uses (opentype.js), and each line is drawn as its own row: a highlight that runs onto the next line gets its
// band on both lines, as `box-decoration-break: clone` does for `.hl` on the pages.

import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'
import opentype from 'opentype.js'
import {
  INK,
  MUTED,
  SHARE_HEIGHT,
  SHARE_STYLES,
  SHARE_WIDTH,
  SITE_HOST,
  clampLines,
  headlineLines,
  highlightRange,
  shareHeadline,
  sizesFrom,
  type Piece,
  type ShareKind,
  type ShareTexts,
} from './seo.ts'

// The left column: 820px wide; padding 56px top and bottom, 64px left, 48px right.
const LEFT = 820
const PAD = { top: 56, right: 48, bottom: 56, left: 64 }
const TEXT_WIDTH = LEFT - PAD.left - PAD.right // 708
const RIGHT = SHARE_WIDTH - LEFT // 380
const LINE_HEIGHT = 1.06
const LETTER_SPACING = -0.02 // em
const BAND_PAD = 0.06 // em, each side

type Assets = {
  fonts: { name: string; data: Buffer; weight: 700 | 800; style: 'normal' }[]
  measureFonts: opentype.Font[]
  svg: Record<'logo' | 'teacher' | 'parent' | 'tgi', string>
}

let assets: Promise<Assets> | null = null
const loadAssets = () =>
  (assets ||= (async () => {
    // Each path written out in full from the project root, so Next.js traces the file into the deployed function
    // (the pictures are redrawn there after a publish).
    const [b700, b800, e700, e800, logo, teacher, parent, tgi] = await Promise.all([
      readFile(join(process.cwd(), 'assets/fonts/Inter-latin-700.woff')),
      readFile(join(process.cwd(), 'assets/fonts/Inter-latin-800.woff')),
      readFile(join(process.cwd(), 'assets/fonts/Inter-latin-ext-700.woff')),
      readFile(join(process.cwd(), 'assets/fonts/Inter-latin-ext-800.woff')),
      readFile(join(process.cwd(), 'public/brand/logo-horizontal.svg')),
      readFile(join(process.cwd(), 'public/brand/mascot-teacher.svg')),
      readFile(join(process.cwd(), 'public/brand/mascot-parent.svg')),
      readFile(join(process.cwd(), 'public/brand/mascot-tgi.svg')),
    ])
    // The renderer draws nothing for an SVG whose root has a `style` (the logo's, left by its animation export,
    // sets width and height to 100%). It and the files' embedded content-credential metadata are left out of the
    // copy drawn here; the files themselves are unchanged.
    const dataUri = (b: Buffer) => {
      const svg = b
        .toString('utf8')
        .replace(/<metadata>[\s\S]*?<\/metadata>/g, '')
        .replace(/^(\s*<svg\b[^>]*?)\s+style="[^"]*"/, '$1')
      return `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`
    }
    const parse = (b: Buffer) => opentype.parse(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength))
    return {
      // Latin first; Latin Extended for the letters Latin does not have.
      fonts: [
        { name: 'Inter', data: b700, weight: 700, style: 'normal' },
        { name: 'Inter', data: b800, weight: 800, style: 'normal' },
        { name: 'Inter', data: e700, weight: 700, style: 'normal' },
        { name: 'Inter', data: e800, weight: 800, style: 'normal' },
      ],
      measureFonts: [parse(b800), parse(e800)],
      svg: { logo: dataUri(logo), teacher: dataUri(teacher), parent: dataUri(parent), tgi: dataUri(tgi) },
    }
  })())

/** The width of a run of headline text (weight 800) at `size`, as Satori measures it. */
function measurer(fonts: opentype.Font[], size: number) {
  const fontFor = (c: string) => fonts.find((f) => f.charToGlyphIndex(c) > 0) || fonts[0]
  return (text: string) => {
    let width = 0
    let run = ''
    let font: opentype.Font | null = null
    const flush = () => {
      if (run && font) width += font.getAdvanceWidth(run, size, { kerning: true, letterSpacing: LETTER_SPACING } as opentype.RenderOptions)
      run = ''
    }
    for (const c of text) {
      const f = fontFor(c)
      if (f !== font) {
        flush()
        font = f
      }
      run += c
    }
    flush()
    return width
  }
}

/** The headline at the largest size the rule allows that fits in four lines; at 48px, cut to four lines if it must be. */
export function layoutHeadline(texts: ShareTexts | null | undefined, fonts: opentype.Font[]) {
  const headline = shareHeadline(texts)
  const range = highlightRange(texts?.headline, texts?.highlight)
  const sizes = sizesFrom(headline)
  for (const size of sizes) {
    const measure = measurer(fonts, size)
    const laid = headlineLines(headline, range, TEXT_WIDTH, measure, BAND_PAD * size)
    if (laid.fits || size === sizes[sizes.length - 1]) {
      const lines = laid.fits ? laid.lines : clampLines(laid.lines, TEXT_WIDTH, measure, BAND_PAD * size)
      return { headline, size, lines }
    }
  }
  throw new Error('unreachable')
}

const MASCOTS: Record<ShareKind, { src: 'teacher' | 'parent' | 'tgi'; size: number; pos: Record<string, number> }[]> = {
  teachers: [{ src: 'teacher', size: 330, pos: { right: 0, bottom: 0 } }],
  parents: [{ src: 'parent', size: 260, pos: { left: 60, bottom: 0 } }],
  site: [
    { src: 'tgi', size: 176, pos: { left: 38, top: 92 } },
    { src: 'parent', size: 150, pos: { left: 38, bottom: 0 } },
    { src: 'teacher', size: 192, pos: { right: 0, bottom: 0 } },
  ],
}

function Line({ pieces, size, light }: { pieces: Piece[]; size: number; light: string }) {
  return (
    <div style={{ display: 'flex', height: size * LINE_HEIGHT }}>
      {pieces.map((p, i) => (
        <span
          key={i}
          style={{
            whiteSpace: 'pre',
            ...(p.hl
              ? {
                  backgroundImage: `linear-gradient(transparent 14%, ${light} 14%, ${light} 86%, transparent 86%)`,
                  paddingLeft: `${BAND_PAD}em`,
                  paddingRight: `${BAND_PAD}em`,
                }
              : {}),
          }}
        >
          {p.text}
        </span>
      ))}
    </div>
  )
}

/** The PNG of one picture. */
export async function drawSharePicture(kind: ShareKind, texts: ShareTexts | null | undefined): Promise<ImageResponse> {
  const { fonts, measureFonts, svg } = await loadAssets()
  const style = SHARE_STYLES[kind]
  const { size, lines } = layoutHeadline(texts, measureFonts)
  return new ImageResponse(
    (
      <div style={{ width: SHARE_WIDTH, height: SHARE_HEIGHT, display: 'flex', background: '#fff', fontFamily: 'Inter', color: INK }}>
        <div
          style={{
            width: LEFT,
            height: SHARE_HEIGHT,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: `${PAD.top}px ${PAD.right}px ${PAD.bottom}px ${PAD.left}px`,
          }}
        >
          <img src={svg.logo} width={328} height={64} style={{ width: 328, height: 64 }} />
          <div style={{ display: 'flex', flexDirection: 'column', fontSize: size, fontWeight: 800, lineHeight: LINE_HEIGHT, letterSpacing: `${LETTER_SPACING}em` }}>
            {lines.map((pieces, i) => (
              <Line key={i} pieces={pieces} size={size} light={style.light} />
            ))}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
            <span style={{ background: style.accent, color: INK, fontSize: 26, fontWeight: 800, padding: '12px 26px', borderRadius: 999 }}>
              {style.label}
            </span>
            <span style={{ fontSize: 26, fontWeight: 700, color: MUTED }}>{SITE_HOST}</span>
          </div>
        </div>
        <div style={{ width: RIGHT, height: SHARE_HEIGHT, display: 'flex', position: 'relative', background: style.light }}>
          {MASCOTS[kind].map((m, i) => (
            <img key={i} src={svg[m.src]} width={m.size} height={m.size} style={{ position: 'absolute', width: m.size, height: m.size, ...m.pos }} />
          ))}
        </div>
      </div>
    ),
    { width: SHARE_WIDTH, height: SHARE_HEIGHT, fonts },
  )
}
