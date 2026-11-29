import type { Metadata } from 'next'
import { Inter } from 'next/font/google'
import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL, TITLE_TEMPLATE } from '@/lib/seo'

const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '700', '800'], variable: '--font-inter' })

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  // A page's own name goes into the template; an SEO title filled in Studio replaces the whole title (lib/seo.ts).
  title: { default: SITE_NAME, template: TITLE_TEMPLATE },
  description: DEFAULT_DESCRIPTION,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        {/* Round 19: the game pictures come from Sanity's image CDN; open the connection before the first one is asked for. */}
        <link rel="preconnect" href="https://cdn.sanity.io" />
      </head>
      <body>{children}</body>
    </html>
  )
}
