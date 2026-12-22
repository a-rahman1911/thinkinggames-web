import { CookieSettings } from './consent/CookieSettings'
import { FooterLogo } from './FooterLogo'
import { Highlight } from './Highlight'
import { showsStatement } from '@/lib/site'
import type { Settings } from '@/sanity/types'

// Shown only while Studio has no footer links. The real links are set in Studio (Site settings → Footer links).
const FALLBACK_LINKS = [{ label: 'Privacy', url: '/privacy' }]

/** `cookieSettings`: tracking is switched on (round 14), so the links end with "Cookie settings". Without it the footer is as it was. Round 27: "Show the footer statement" off leaves only the logo and links row, without its top line. */
export function Footer({ settings, cookieSettings }: { settings: Settings; cookieSettings?: boolean }) {
  const links = settings?.footerLinks?.length ? settings.footerLinks : FALLBACK_LINKS
  const statement = showsStatement(settings)
  return (
    <div className="ftr">
      {statement && (settings?.mission || settings?.missionLabel) && (
        <div className="wrap ftr-mission">
          {settings.missionLabel && <div className="ftr-label">{settings.missionLabel}</div>}
          {settings.mission && (
            <p>
              <Highlight text={settings.mission} highlight={settings.missionHighlight} className="accent" />
            </p>
          )}
        </div>
      )}
      <footer className={statement ? 'ftr-bar' : 'ftr-bar alone'}>
        <div className="wrap">
          <FooterLogo />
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
