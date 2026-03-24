import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/adminGuard'

const DPO_DEFAULT_API_URL = 'https://secure.3gdirectpay.com/API/v6/'
const DPO_DEFAULT_CHECKOUT_BASE_URL = 'https://secure.3gdirectpay.com/payv3.php'

const PAYMENT_CONFIRMED_STATUSES = new Set(['PAID', 'COMPLETE', 'COMPLETED', 'APPROVED', 'SUCCESS'])
const PLAN_PRICING = {
  standard: 9.99,
  premium: 20,
  oneoff: 30,
} as const
const SUPPORTED_CURRENCIES = new Set(['USD', 'ZMW'])

type PaidPlan = keyof typeof PLAN_PRICING

type BillingRequestBody = {
  action?: 'create' | 'verify' | 'cancel'
  currency?: string
  plan?: string
  redirectUrl?: string
  backUrl?: string
  transactionToken?: string
  customer?: {
    firstName?: string
    lastName?: string
    email?: string
    phone?: string
    address?: string
    city?: string
    state?: string
    postalCode?: string
    country?: string
  }
}

type BillingConfig = {
  apiUrl: string
  checkoutBaseUrl: string
  companyToken: string
  serviceType: string
  callbackBaseUrl: string
}

const extractXmlTag = (xml: string, tag: string) => {
  const regex = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i')
  const match = xml.match(regex)
  return match ? match[1].trim() : null
}

const escapeXml = (value: string) =>
  value.replace(/[<>&'\"]/g, (char) => {
    switch (char) {
      case '<':
        return '&lt;'
      case '>':
        return '&gt;'
      case '&':
        return '&amp;'
      case "'":
        return '&apos;'
      case '"':
        return '&quot;'
      default:
        return char
    }
  })

const isLocalOrPrivateHost = (host: string) => {
  const hostname = host.trim().toLowerCase()
  if (!hostname) return true
  if (hostname === 'localhost' || hostname.endsWith('.localhost')) return true
  if (hostname === '127.0.0.1' || hostname === '::1') return true
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true
  if (/^172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(hostname)) return true
  return false
}

const toTrimmedString = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

const sanitizeErrorMessage = (message: string | null | undefined, fallback: string) => {
  const cleaned = toTrimmedString(message)
  if (!cleaned) return fallback
  return cleaned.slice(0, 240)
}

const requireEnv = (name: string) => {
  const value = process.env[name]?.trim()
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value
}

const resolvePublicCallbackBaseUrl = () => {
  const candidates = [
    process.env.DPO_CALLBACK_BASE_URL,
    process.env.SITE_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
  ]

  for (const candidate of candidates) {
    if (!candidate) continue
    const normalized = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`

    try {
      const parsed = new URL(normalized)
      if (isLocalOrPrivateHost(parsed.hostname)) continue
      if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') continue
      return parsed.origin
    } catch {
      continue
    }
  }

  return null
}

const getBillingConfig = (): BillingConfig => {
  const callbackBaseUrl = resolvePublicCallbackBaseUrl()
  if (!callbackBaseUrl) {
    throw new Error('Missing valid public callback base URL for payment provider callbacks')
  }

  const companyToken = requireEnv('DPO_COMPANY_TOKEN')
  const serviceType = requireEnv('DPO_SERVICE_TYPE')

  const apiUrl = process.env.DPO_API_URL?.trim() || DPO_DEFAULT_API_URL
  const checkoutBaseUrl = process.env.DPO_CHECKOUT_BASE_URL?.trim() || DPO_DEFAULT_CHECKOUT_BASE_URL

  // Validate URLs at startup of request to fail fast on bad configuration.
  new URL(apiUrl)
  new URL(checkoutBaseUrl)

  return {
    apiUrl,
    checkoutBaseUrl,
    companyToken,
    serviceType,
    callbackBaseUrl,
  }
}

const normalizePhone = (phone: string) => phone.replace(/\D/g, '')

const isValidEmail = (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)

const normalizePlan = (value: string): PaidPlan | null => {
  const normalized = value.trim().toLowerCase()
  if (normalized === 'standard' || normalized === 'premium' || normalized === 'oneoff') {
    return normalized
  }
  return null
}

const buildSafeCallbackUrl = (providedUrl: string | undefined, callbackBaseUrl: string, fallbackPath: string) => {
  const base = new URL(callbackBaseUrl)
  const candidate = toTrimmedString(providedUrl)

  if (!candidate) {
    return new URL(fallbackPath, base).toString()
  }

  let parsed: URL
  try {
    parsed = new URL(candidate, base)
  } catch {
    throw new Error('Invalid callback URL provided')
  }

  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Invalid callback protocol')
  }

  // Enforce provider callbacks to our configured public origin only.
  return new URL(`${parsed.pathname}${parsed.search}${parsed.hash}`, base).toString()
}

const buildCheckoutUrl = (checkoutBaseUrl: string, token: string) => {
  const url = new URL(checkoutBaseUrl)
  url.searchParams.set('ID', token)
  return url.toString()
}

export async function POST(request: Request) {
  try {
    const supabase = await getServerSupabase()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = (await request.json().catch(() => null)) as BillingRequestBody | null
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 })
    }

    const action = body.action
    if (action !== 'create' && action !== 'verify' && action !== 'cancel') {
      return NextResponse.json({ error: 'Unsupported billing action.' }, { status: 400 })
    }

    const config = getBillingConfig()

    // ── CANCEL ──────────────────────────────────────────────────────────────
    // Marks the subscription to not renew. It stays active until end_date.
    if (action === 'cancel') {
      const { data: sub, error: subLookupError } = await supabase
        .from('subscriptions')
        .select('id, plan_id, end_date, cancel_at_period_end')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .gt('end_date', new Date().toISOString())
        .order('end_date', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (subLookupError) {
        console.error('Failed to look up subscription for cancellation:', subLookupError)
        return NextResponse.json({ error: 'Could not find active subscription.' }, { status: 500 })
      }

      if (!sub) {
        return NextResponse.json({ error: 'No active subscription found to cancel.' }, { status: 404 })
      }

      if (sub.cancel_at_period_end) {
        return NextResponse.json({
          data: { alreadyCancelled: true, endDate: sub.end_date },
        })
      }

      const now = new Date().toISOString()
      const { error: cancelError } = await supabase
        .from('subscriptions')
        .update({
          cancel_at_period_end: true,
          cancelled_at: now,
          recurring_enabled: false,
          recurring_status: 'cancelled',
          updated_at: now,
        })
        .eq('id', sub.id)
        .eq('user_id', user.id)

      if (cancelError) {
        console.error('Failed to cancel subscription:', cancelError)
        return NextResponse.json({ error: 'Failed to schedule cancellation.' }, { status: 500 })
      }

      return NextResponse.json({
        data: { cancelled: true, endDate: sub.end_date },
      })
    }

    if (action === 'verify') {
      const transactionToken = toTrimmedString(body.transactionToken)
      if (!transactionToken || !/^[A-Za-z0-9\-]{6,120}$/.test(transactionToken)) {
        return NextResponse.json({ error: 'Transaction token is required.' }, { status: 400 })
      }

      const verifyXml = `<?xml version="1.0" encoding="utf-8"?><API3G><Request>verifyToken</Request><CompanyToken>${escapeXml(
        config.companyToken
      )}</CompanyToken><TransactionToken>${escapeXml(transactionToken)}</TransactionToken></API3G>`

      const verifyResponse = await fetch(config.apiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/xml',
          Accept: 'application/xml',
          'User-Agent': 'IELTSPrepBilling/1.0',
          'Cache-Control': 'no-store',
        },
        body: verifyXml,
        cache: 'no-store',
      })

      const verifyText = await verifyResponse.text()
      const result = extractXmlTag(verifyText, 'Result')
      const explanation = extractXmlTag(verifyText, 'ResultExplanation')
      const status = extractXmlTag(verifyText, 'TransactionStatus')
      const normalizedStatus = status?.trim().toUpperCase() ?? ''
      const transactionAmount = extractXmlTag(verifyText, 'TransactionAmount')
      const transactionCurrency = extractXmlTag(verifyText, 'TransactionCurrency')

      if (!verifyResponse.ok || !result) {
        return NextResponse.json(
          { error: sanitizeErrorMessage(explanation, 'Verification failed.') },
          { status: 400 }
        )
      }

      // DPO's authoritative paid signal is Result === '000'.
      // TransactionStatus is not always populated in sandbox / certain transaction types.
      const isPaidStatus = result === '000' || PAYMENT_CONFIRMED_STATUSES.has(normalizedStatus)

      if (isPaidStatus) {
        const { data: subData, error: subscriptionLookupError } = await supabase
          .from('subscriptions')
          .select('*')
          .eq('user_id', user.id)
          .eq('transaction_token', transactionToken)
          .single()

        if (subscriptionLookupError) {
          console.error('Failed to find subscription for verified payment:', subscriptionLookupError)
          return NextResponse.json({ error: 'Could not locate the subscription for this payment.' }, { status: 500 })
        }

        if (!subData) {
          return NextResponse.json(
            { error: 'Payment was verified, but no matching subscription record was found.' },
            { status: 404 }
          )
        }

        const now = new Date()
        const endDate = new Date(now)

        if (subData.plan_id === 'standard' || subData.plan_id === 'premium') {
          endDate.setMonth(endDate.getMonth() + 1)
        } else if (subData.plan_id === 'oneoff') {
          endDate.setMonth(endDate.getMonth() + 3)
        }

        const { error: expireExistingError } = await supabase
          .from('subscriptions')
          .update({
            status: 'expired',
            end_date: now.toISOString(),
            updated_at: now.toISOString(),
          })
          .eq('user_id', user.id)
          .eq('status', 'active')
          .neq('id', subData.id)

        if (expireExistingError) {
          console.error('Failed to expire previous active subscriptions:', expireExistingError)
          return NextResponse.json({ error: 'Could not switch from the previous subscription.' }, { status: 500 })
        }

        const { error: updateError } = await supabase
          .from('subscriptions')
          .update({
            status: 'active',
            start_date: now.toISOString(),
            end_date: endDate.toISOString(),
            updated_at: now.toISOString(),
            next_billing_date:
              subData.plan_id === 'standard' || subData.plan_id === 'premium' ? endDate.toISOString() : null,
            recurring_enabled: subData.plan_id === 'standard' || subData.plan_id === 'premium',
            recurring_status:
              subData.plan_id === 'standard' || subData.plan_id === 'premium' ? 'pending_subscription_token' : null,
          })
          .eq('id', subData.id)
          .eq('user_id', user.id)

        if (updateError) {
          console.error('Failed to update subscription after payment:', updateError)
          return NextResponse.json(
            { error: 'Payment was confirmed, but activating the subscription failed.' },
            { status: 500 }
          )
        }
      }

      return NextResponse.json({
        data: {
          result,
          status,
          normalizedStatus,
          subscriptionActivated: isPaidStatus,
          explanation: sanitizeErrorMessage(explanation, 'Verification completed.'),
          amount: transactionAmount,
          currency: transactionCurrency,
        },
      })
    }

    const plan = normalizePlan(toTrimmedString(body.plan))
    if (!plan) {
      return NextResponse.json({ error: 'A valid paid plan is required.' }, { status: 400 })
    }

    const selectedCurrency = toTrimmedString(body.currency || 'USD').toUpperCase()
    if (!SUPPORTED_CURRENCIES.has(selectedCurrency)) {
      return NextResponse.json({ error: 'Unsupported currency.' }, { status: 400 })
    }

    const amount = PLAN_PRICING[plan]
    const customer = body.customer ?? {}

    const firstName = toTrimmedString(customer.firstName)
    const lastName = toTrimmedString(customer.lastName)
    const email = toTrimmedString(customer.email).toLowerCase()
    const phone = normalizePhone(toTrimmedString(customer.phone))
    const address = toTrimmedString(customer.address)
    const city = toTrimmedString(customer.city)
    const postalCode = toTrimmedString(customer.postalCode)
    const country = toTrimmedString(customer.country).toUpperCase()

    if (!firstName || !lastName || !email || !phone) {
      return NextResponse.json({ error: 'Customer details are required.' }, { status: 400 })
    }
    if (!isValidEmail(email)) {
      return NextResponse.json({ error: 'A valid customer email is required.' }, { status: 400 })
    }
    if (phone.length < 7 || phone.length > 15) {
      return NextResponse.json({ error: 'A valid customer phone number is required.' }, { status: 400 })
    }
    if (!address || !city || !postalCode || !country) {
      return NextResponse.json({ error: 'Customer address details are required.' }, { status: 400 })
    }
    if (!/^[A-Z]{2}$/.test(country)) {
      return NextResponse.json({ error: 'Country code must be 2 letters.' }, { status: 400 })
    }

    const redirectUrl = buildSafeCallbackUrl(body.redirectUrl, config.callbackBaseUrl, '/dashboard/subscription')
    const backUrl = buildSafeCallbackUrl(body.backUrl, config.callbackBaseUrl, '/#pricing')

    const reference = `IELTS${plan}${Date.now()}${Math.floor(Math.random() * 1000)}`.replace(/[^a-zA-Z0-9]/g, '')
    const pendingToken = `pending:${reference}`

    const { data: newSub, error: dbError } = await supabase
      .from('subscriptions')
      .insert({
        user_id: user.id,
        plan_id: plan,
        status: 'pending',
        amount,
        currency: selectedCurrency,
        transaction_token: pendingToken,
        customer_email: email,
        recurring_enabled: plan === 'standard' || plan === 'premium',
        recurring_status: plan === 'standard' || plan === 'premium' ? 'pending_initial_payment' : null,
      })
      .select()
      .single()

    if (dbError || !newSub?.id) {
      console.error('Failed to create pending subscription:', dbError)
      return NextResponse.json({ error: 'Database error creating subscription.' }, { status: 500 })
    }

    const serviceDescription = `IELTS Prep ${plan} plan`
    const now = new Date()
    const serviceDate = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(
      2,
      '0'
    )} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`

    const createXml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${escapeXml(config.companyToken)}</CompanyToken>
  <Request>createToken</Request>
  <Transaction>
    <PaymentAmount>${amount.toFixed(2)}</PaymentAmount>
    <PaymentCurrency>${escapeXml(selectedCurrency)}</PaymentCurrency>
    <CompanyRef>${escapeXml(reference)}</CompanyRef>
    <RedirectURL>${escapeXml(redirectUrl)}</RedirectURL>
    <BackURL>${escapeXml(backUrl)}</BackURL>
    <CompanyRefUnique>0</CompanyRefUnique>
    <PTL>5</PTL>
  </Transaction>
  <Services>
    <Service>
      <ServiceType>${escapeXml(config.serviceType)}</ServiceType>
      <ServiceDescription>${escapeXml(serviceDescription)}</ServiceDescription>
      <ServiceDate>${escapeXml(serviceDate)}</ServiceDate>
    </Service>
  </Services>
</API3G>`

    const response = await fetch(config.apiUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/xml',
        Accept: 'application/xml',
        'User-Agent': 'IELTSPrepBilling/1.0',
        'Cache-Control': 'no-store',
      },
      body: createXml,
      cache: 'no-store',
    })

    const responseText = await response.text()
    const result = extractXmlTag(responseText, 'Result')
    const explanation = extractXmlTag(responseText, 'ResultExplanation')
    const token = extractXmlTag(responseText, 'TransToken') ?? extractXmlTag(responseText, 'TransactionToken')
    const cloudFrontBlocked = response.status === 403 && /cloudfront|request blocked/i.test(responseText)

    if (!response.ok || !result || result !== '000' || !token) {
      await supabase.from('subscriptions').delete().eq('id', newSub.id)

      return NextResponse.json(
        {
          error: cloudFrontBlocked
            ? 'Payment provider blocked the request. Ensure callback URLs use a public HTTPS domain (not localhost).'
            : sanitizeErrorMessage(explanation, 'Payment initiation failed.'),
          result: result ?? 'unknown',
        },
        { status: 400 }
      )
    }

    const { error: updateTokenError } = await supabase
      .from('subscriptions')
      .update({ transaction_token: token })
      .eq('id', newSub.id)
      .eq('user_id', user.id)

    if (updateTokenError) {
      console.error('Failed to persist provider transaction token:', updateTokenError)
      return NextResponse.json({ error: 'Could not finalize payment setup.' }, { status: 500 })
    }

    const paymentUrl = buildCheckoutUrl(config.checkoutBaseUrl, token)
    return NextResponse.json({ data: { token, paymentUrl } })
  } catch (error: unknown) {
    console.error('Billing route error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

