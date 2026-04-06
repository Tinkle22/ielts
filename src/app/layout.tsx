import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'
import { AuthProvider } from '@/context/AuthContext'
import { TopBarLoader } from '@/components/TopBarLoader'
import { SessionGuardProvider } from '@/components/SessionGuardProvider'
import { getSiteUrl, getSiteUrlObject } from '@/lib/seo'

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
})

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
})

const siteUrl = getSiteUrl()
const googleVerification = process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION || process.env.GOOGLE_SITE_VERIFICATION

export const metadata: Metadata = {
  metadataBase: getSiteUrlObject(),
  title: {
    default: 'IELTS PREP | AI IELTS Speaking and Writing Practice',
    template: '%s | IELTS PREP',
  },
  description:
    'Practice IELTS speaking and writing with instant AI feedback, estimated band scores, and clear improvement guidance.',
  applicationName: 'IELTS PREP',
  keywords: [
    'IELTS',
    'IELTS prep',
    'IELTS speaking practice',
    'IELTS writing practice',
    'AI IELTS feedback',
    'band score prediction',
  ],
  authors: [{ name: 'IELTS PREP Team' }],
  creator: 'IELTS PREP',
  publisher: 'IELTS PREP',
  category: 'education',
  alternates: {
    canonical: '/',
    languages: {
      'en-US': '/',
    },
  },
  openGraph: {
    title: 'IELTS PREP | AI IELTS Speaking and Writing Practice',
    description:
      'Practice IELTS speaking and writing with instant AI feedback, estimated band scores, and clear improvement guidance.',
    url: '/',
    siteName: 'IELTS PREP',
    locale: 'en_US',
    type: 'website',
    images: [
      {
        url: '/opengraph-image.png',
        width: 1200,
        height: 630,
        alt: 'IELTS PREP - AI IELTS Speaking and Writing Practice',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'IELTS PREP | AI IELTS Speaking and Writing Practice',
    description:
      'Practice IELTS speaking and writing with instant AI feedback, estimated band scores, and clear improvement guidance.',
    images: ['/twitter-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  verification: {
    google: googleVerification,
  },
  icons: {
    icon: [{ url: '/icon.svg', type: 'image/svg+xml' }],
    apple: [{ url: '/icon.svg' }],
  },
  manifest: '/manifest.webmanifest',
}

const structuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'WebSite',
      name: 'IELTS PREP',
      url: siteUrl,
      inLanguage: 'en',
      description:
        'IELTS preparation platform with AI feedback for speaking and writing practice.',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${siteUrl}/speaking-tips?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@type': 'Organization',
      name: 'IELTS PREP',
      url: siteUrl,
      logo: `${siteUrl}/icon.svg`,
    },
    {
      '@type': 'SoftwareApplication',
      name: 'IELTS PREP',
      applicationCategory: 'EducationalApplication',
      operatingSystem: 'Web',
      url: siteUrl,
      description:
        'AI IELTS speaking and writing practice platform with instant feedback and band score guidance.',
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
        availability: 'https://schema.org/InStock',
      },
    },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable} bg-background text-foreground antialiased`}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        />
        <TopBarLoader scope="non-dashboard" />
        <AuthProvider>
          <SessionGuardProvider>{children}</SessionGuardProvider>
        </AuthProvider>
      </body>
    </html>
  )
}
