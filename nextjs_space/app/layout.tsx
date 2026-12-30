import type { Metadata, Viewport } from 'next'
import { Bricolage_Grotesque, DM_Sans, JetBrains_Mono } from 'next/font/google'
import './globals.css'
import { ThemeProvider } from '@/components/theme-provider'
import { Toaster } from '@/components/ui/sonner'
import { ChunkLoadErrorHandler } from '@/components/chunk-load-error-handler'

export const dynamic = 'force-dynamic'

const body = DM_Sans({ subsets: ['latin'], variable: '--font-sans' })
const display = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-display' })
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono' })

const description = 'Party card games for 3 to 10 friends, each on their own screen. Play Alibi Club or CAH with a room code and no sign-up.'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? 'http://localhost:3000'),
  title: 'Card Table: Alibi Club and CAH',
  description,
  manifest: '/manifest.webmanifest',
  appleWebApp: { capable: true, title: 'Card Table' },
  icons: { icon: '/favicon.svg', shortcut: '/favicon.svg', apple: '/icon-192.png' },
  openGraph: { title: 'Card Table: Alibi Club and CAH', description, images: ['/og-card-table.png'] },
  twitter: { card: 'summary_large_image', images: ['/og-card-table.png'] },
}

export const viewport: Viewport = { themeColor: '#143539' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script src="https://apps.abacus.ai/chatllm/appllm-lib.js" async></script>
      </head>
      <body className={`${body.variable} ${display.variable} ${mono.variable} font-sans`} suppressHydrationWarning>
        <ThemeProvider attribute="class" defaultTheme="system" enableSystem disableTransitionOnChange>
          {children}
          <Toaster position="top-center" />
          {/* Do not remove: handles chunk loading races in the dev server. */}
          <ChunkLoadErrorHandler />
        </ThemeProvider>
      </body>
    </html>
  )
}
