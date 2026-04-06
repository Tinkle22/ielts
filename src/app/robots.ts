import type { MetadataRoute } from 'next'
import { getSiteUrl } from '@/lib/seo'

export default function robots(): MetadataRoute.Robots {
  const siteUrl = getSiteUrl()

  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/speaking', '/writing', '/speaking-tips'],
        disallow: [
          '/admin',
          '/dashboard',
          '/api',
          '/auth',
          '/onboarding',
          '/feedback',
          '/login',
          '/register',
          '/sentry-example-page',
          '/403',
        ],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
    host: siteUrl,
  }
}
