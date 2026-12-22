import { groq } from 'next-sanity'

// Games carry facts only. Filters and badges are derived in lib/derive.ts,
// after resolve() folds the audience's overrides (teachers{} or parents{}) into the shared values.
const overrideFields = groq`
  url, subtitle, image, icon, minutes, feelsLike, badges, featured,
  "skills": skills[]->{ _id, title, order }
`

const gameFields = groq`
  _id, name, subtitle, url, site, image, icon,
  ageFrom, ageTo, minutes, players, cost, offline, noReading, platforms, feelsLike,
  hidden,
  "skills": skills[]->{ _id, title, order },
  teachers{ show, grades, ${overrideFields} },
  parents{ show, "when": when[]->{ _id, title, order }, ${overrideFields} }
`

// "Brands we support". A brand needs a URL to show. The logo is optional: without one the chip shows the name.
const brands = (audience: 'Teachers' | 'Parents') => groq`
  "brands": *[_type == "brand" && showOn${audience} == true && defined(url)]
    | order(${audience.toLowerCase()}Order asc, name asc){ _id, name, url, logo }
`

export const settingsQuery = groq`*[_type == "siteSettings"][0]{ missionLabel, mission, missionHighlight, showMission, footerLinks[]{label, url} }`

// The welcome pop-up on "/". The document type and id are still "homePage", from when this was the home page.
export const welcomeQuery = groq`*[_type == "homePage"][0]{ enabled, label, headline, highlight, subline, panels[]{persona, eyebrow, title, cta}, note }`

// A moment's games array is the source of truth for which games it holds and in what order.
// Games that are off the Teachers page or hidden are left out; the order is kept.
// The page documents are read whole ("page"), so round 23's `layout` field comes with them.
export const teachersQuery = groq`{
  "page": *[_type == "teachersPage"][0],
  "moments": *[_type == "moment"] | order(order asc){
    _id, title, blurb,
    "games": games[@->teachers.show == true && @->hidden != true]->{${gameFields}}
  },
  ${brands('Teachers')}
}`

export const parentsQuery = groq`{
  "page": *[_type == "parentsPage"][0],
  "games": *[_type == "game" && parents.show == true && hidden != true]{${gameFields}},
  "skills": *[_type == "skill"] | order(order asc, title asc){ _id, title },
  ${brands('Parents')}
}`

// ---- Ideas (round 11) ----
// The switch and the section's texts. Fetched first: when the section is off, nothing else is fetched.
export const ideasPageQuery = groq`*[_type == "ideasPage"][0]{ enabled, navLabel, headline, highlight, intro, seo }`

// Every article, newest first. A Game block carries its game with the same fields the library pages use,
// or null when the game no longer exists; lib/ideas.ts leaves out missing and hidden games.
export const articlesQuery = groq`*[_type == "article" && defined(slug.current)] | order(publishedAt desc, _createdAt desc){
  _id, _createdAt, _updatedAt, title, "slug": slug.current, audience, summary, cover, author, publishedAt, seo,
  body[]{ ..., _type == "gameCard" => { "game": game->{${gameFields}} } }
}`

// ---- Privacy policy (round 13) ----
export const privacyPageQuery = groq`*[_type == "privacyPage"][0]{ _updatedAt, title, updated, body, seo }`

// ---- Tracking and cookie banner (round 14) ----
export const trackingQuery = groq`*[_type == "tracking"][0]{ enabled, askFirst, bannerStyle, countBanner, text, acceptLabel, declineLabel, gpcText, googleTagId, googleParentConversion, googleTeacherConversion, googleParentEngaged, googleTeacherEngaged, metaPixelId }`

// ---- Search and share (round 19) ----
// The words of the three share pictures (lib/share-picture.tsx): the Teachers and Parents headlines, and the
// welcome pop-up's for the Site picture.
export const shareTextsQuery = groq`{
  "teachers": *[_type == "teachersPage"][0]{ headline, highlight },
  "parents": *[_type == "parentsPage"][0]{ headline, highlight },
  "site": *[_type == "homePage"][0]{ headline, highlight }
}`
