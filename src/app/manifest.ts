import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'IELTS PREP',
    short_name: 'IELTS PREP',
    description:
      'Practice IELTS speaking and writing with instant AI feedback and estimated band scores.',
    start_url: '/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#1e40af',
    lang: 'en-US',
    categories: ['education', 'productivity'],
    icons: [
      {
        src: '/icon.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
      },
    ],
  }
}
