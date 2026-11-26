import './globals.css'
import Link from 'next/link'

export const metadata = {
  title: 'Crossroads',
  description: 'Weigh up a decision and see which way to go.',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="wordmark">
            <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
              <path d="M11 21V9M11 9L4 2M11 9l7-7" stroke="currentColor" strokeWidth="2.4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Crossroads
          </Link>
        </header>
        <main className="page">{children}</main>
      </body>
    </html>
  )
}
