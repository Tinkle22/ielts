export const DEFAULT_SITE_URL = 'https://ieltsprep.digital'

const normalizeSiteUrl = (raw: string) => {
  const trimmed = raw.trim()
  if (!trimmed) return DEFAULT_SITE_URL

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`

  try {
    const parsed = new URL(withProtocol)
    return parsed.origin
  } catch {
    return DEFAULT_SITE_URL
  }
}

export const getSiteUrl = () =>
  normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL || process.env.SITE_URL || DEFAULT_SITE_URL)

export const getSiteUrlObject = () => new URL(getSiteUrl())

export const getCanonicalUrl = (path = '/') => {
  const safePath = path.startsWith('/') ? path : `/${path}`
  return `${getSiteUrl()}${safePath}`
}
