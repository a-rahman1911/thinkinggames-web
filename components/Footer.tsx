import { CookieSettings } from './consent/CookieSettings'
import { FooterLogo } from './FooterLogo'
import { Highlight } from './Highlight'
import { showsStatement } from '@/lib/site'
import type { Settings } from '@/sanity/types'

// Shown only while Studio has no footer links. The real links are set in Studio (Site settings → Footer links).
const FALLBACK_LINKS = [{ label: 'Privacy', url: '/privacy' }]

/**
 * One row on computers: the logo, the statement beside it, the links. On phones the links are under the other two.
 * The statement (round 30, design A) uses the row's empty space, so the footer is as tall with it as without it.
 * "Show the footer statement" off (round 27) leaves only the logo and links.
 * `cookieSettings`: tracking is switched on (round 14), so the links end with "Cookie settings".
 */
export function Footer({ settings, cookieSettings }: { settings: Settings; cookieSettings?: boolean }) {
  const links = settings?.footerLinks?.length ? settings.footerLinks : FALLBACK_LINKS
  const statement = showsStatement(settings) ? settings?.mission : undefined
  return (
    <div className="ftr">
      <footer className={statement ? 'ftr-bar has-statement' : 'ftr-bar'}>
        <div className="wrap">
          <FooterLogo />
          {statement && (
            <p className="ftr-statement">
              <Highlight text={statement} highlight={settings?.missionHighlight} className="accent" />
            </p>
          )}
          <nav aria-label="Footer">
            {links.map((l) => (
              <a key={l.url + l.label} href={l.url}>
                {l.label}
              </a>
            ))}
            {cookieSettings && <CookieSettings />}
          </nav>
        </div>
      </footer>
    </div>
  )
}
