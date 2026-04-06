import { getCanonicalUrl } from '@/lib/seo'

export default function Head() {
  const canonical = getCanonicalUrl('/speaking-tips')
  const title = 'IELTS Speaking Tips | IELTS PREP'
  const description =
    'Explore practical IELTS speaking tips, examples, and category-based guidance to improve fluency, pronunciation, vocabulary, and confidence.'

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
