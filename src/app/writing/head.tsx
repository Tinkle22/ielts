import { getCanonicalUrl } from '@/lib/seo'

export default function Head() {
  const canonical = getCanonicalUrl('/writing')
  const title = 'IELTS Writing Practice | IELTS PREP'
  const description =
    'Practice IELTS writing tasks with AI evaluation, detailed scoring insights, and actionable suggestions for coherence, grammar, and task response.'

  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" />
      <link rel="canonical" href={canonical} />

      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={canonical} />
      <meta property="og:type" content="website" />
      <meta property="og:image" content={getCanonicalUrl('/opengraph-image.png')} />

      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={getCanonicalUrl('/twitter-image.png')} />
    </>
  )
}
