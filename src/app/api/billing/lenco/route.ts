import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/adminGuard'
import { calculateDayPricing, computeExpiryDate, MAX_STUDY_DAYS, MIN_STUDY_DAYS } from '@/lib/dayPricing'

const LIPILA_DEFAULT_API_BASE_URL = 'https://api.lipila.dev'
const PAYMENT_CONFIRMED_STATUSES = new Set(['SUCCESSFUL', 'SUCCESS', 'PAID', 'COMPLETE', 'COMPLETED', 'APPROVED'])
const PAYMENT_PENDING_STATUSES = new Set(['PENDING', 'PROCESSING', 'IN_PROGRESS', 'INITIATED'])
const SUPPORTED_CURRENCIES = new Set(['USD', 'ZMW'])

type BillingAction = 'create' | 'verify' | 'cancel'
type PaymentMethod = 'mobile_money' | 'card'

type BillingRequestBody = {
  action?: BillingAction
  currency?: string
  plan?: string
  selectedDays?: number
  redirectUrl?: string
  backUrl?: string
  transactionToken?: string
  referenceId?: string
  paymentMethod?: PaymentMethod
  customer?: {
    fullName?: string
    firstName?: string
    lastName?: string
    email?: string
    phone?: string
    address?: string
    city?: string
    postalCode?: string
    country?: string
  }
}

type BillingConfig = {
  apiBaseUrl: string
  apiKey: string
}

type CustomerInput = {
  fullName: string
  email: string
  phone: string
  address: string
  city: string
  postalCode: string
  country: string
}

type LipilaResponsePayload = {
  referenceId?: string
  amount?: number | string
  currency?: string
  accountNumber?: string
  status?: string
  paymentType?: string
  type?: string
  ipAddress?: string
  identifier?: string
  externalId?: string
  message?: string
  cardRedirectionUrl?: string
  error?: string
}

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

const sanitizeMessage = (message: string | null | undefined, fallback: string) => {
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

const resolveCallbackBaseUrl = (requestOrigin?: string | null) => {
  const candidates = [
    process.env.LIPILA_CALLBACK_BASE_URL,
    process.env.SITE_URL,
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    requestOrigin || undefined,
  ]

  for (const candidate of candidates) {
    if (!candidate) continue
    const normalized = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`

    try {
      const parsed = new URL(normalized)
      const isLocalCandidate = isLocalOrPrivateHost(parsed.hostname)
      if (isLocalCandidate && process.env.NODE_ENV === 'production') continue
      if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') continue
      return parsed.origin
    } catch {
      continue
    }
  }

  return null
}

const getBillingConfig = (): BillingConfig => {
  const apiBaseUrl = process.env.LIPILA_API_BASE_URL?.trim() || LIPILA_DEFAULT_API_BASE_URL
  new URL(apiBaseUrl)

  return {
    apiBaseUrl,
    apiKey: requireEnv('LIPILA_API_KEY'),
  }
}

const normalizePlan = (value: string): 'oneoff' | null => {
  const normalized = value.trim().toLowerCase()
  return normalized === 'oneoff' ? 'oneoff' : null
}

const normalizePaymentMethod = (value: string): PaymentMethod | null => {
  const normalized = value.trim().toLowerCase().replace('-', '_')
  if (normalized === 'mobile_money') return 'mobile_money'
  if (normalized === 'card') return 'card'
  return null
}

const parseSelectedDays = (value: unknown) => {
  const rawNumber =
    typeof value === 'number'
      ? value
      : typeof value === 'string' && value.trim()
      ? Number(value.trim())
      : Number.NaN

  if (!Number.isFinite(rawNumber)) return null
  if (!Number.isInteger(rawNumber)) return null
  if (rawNumber < MIN_STUDY_DAYS || rawNumber > MAX_STUDY_DAYS) return null

  return rawNumber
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

  return new URL(`${parsed.pathname}${parsed.search}${parsed.hash}`, base).toString()
}

const appendQueryParams = (targetUrl: string, params: Record<string, string>) => {
  const url = new URL(targetUrl)
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }
  return url.toString()
}

const getReferenceId = () => `IELTS${Date.now()}${Math.floor(Math.random() * 1000)}`.replace(/[^a-zA-Z0-9]/g, '')

const splitCustomerName = (customer: BillingRequestBody['customer'], fallbackEmail: string) => {
  const explicitFirstName = toTrimmedString(customer?.firstName)
  const explicitLastName = toTrimmedString(customer?.lastName)
  if (explicitFirstName && explicitLastName) {
    return { firstName: explicitFirstName, lastName: explicitLastName }
  }

  const fullName = toTrimmedString(customer?.fullName)
  if (fullName) {
    const parts = fullName.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) {
      return { firstName: parts[0], lastName: parts.slice(1).join(' ') }
    }
    return { firstName: fullName, lastName: 'Customer' }
  }

  const emailPrefix = fallbackEmail.split('@')[0]?.trim() || 'Customer'
  return { firstName: emailPrefix, lastName: 'Customer' }
}

const getCustomerInput = (customer: BillingRequestBody['customer'], fallbackEmail: string): CustomerInput => {
  const { firstName, lastName } = splitCustomerName(customer, fallbackEmail)
  const fullName = toTrimmedString(customer?.fullName) || `${firstName} ${lastName}`.trim()

  return {
    fullName,
    email: toTrimmedString(customer?.email) || fallbackEmail,
    phone: toTrimmedString(customer?.phone),
    address: toTrimmedString(customer?.address),
    city: toTrimmedString(customer?.city),
    postalCode: toTrimmedString(customer?.postalCode),
    country: toTrimmedString(customer?.country).toUpperCase() || 'ZM',
  }
}

const buildProviderHeaders = (config: BillingConfig) => ({
  accept: 'application/json',
  'Content-Type': 'application/json',
  'x-api-key': config.apiKey,
})

const getProviderErrorMessage = (payload: LipilaResponsePayload | null, fallback: string) =>
  sanitizeMessage(payload?.message || payload?.error, fallback)

const callLipila = async (
  config: BillingConfig,
  path: string,
  init: Omit<RequestInit, 'headers'> & { headers?: Record<string, string> }
) => {
  const url = new URL(path, config.apiBaseUrl).toString()
  const response = await fetch(url, {
    ...init,
    headers: {
      ...buildProviderHeaders(config),
      ...(init.headers ?? {}),
    },
    cache: 'no-store',
  })

  const payload = (await response.json().catch(() => null)) as LipilaResponsePayload | null
  return { response, payload }
}

const updateProviderState = async (
  supabase: Awaited<ReturnType<typeof getServerSupabase>>,
  subscriptionId: string,
  userId: string,
  values: {
    providerStatus?: string | null
    providerIdentifier?: string | null
    providerMessage?: string | null
    providerPaymentType?: string | null
    providerReference?: string | null
    providerVerifiedAt?: string | null
  }
) => {
  const { error } = await supabase
    .from('subscriptions')
    .update({
      provider_status: values.providerStatus ?? null,
      provider_identifier: values.providerIdentifier ?? null,
      provider_message: values.providerMessage ?? null,
      provider_payment_type: values.providerPaymentType ?? null,
      provider_reference: values.providerReference ?? null,
      provider_verified_at: values.providerVerifiedAt ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', subscriptionId)
    .eq('user_id', userId)

  if (error) {
    console.warn('Skipping provider metadata update:', error.message)
  }
}

const updateCheckoutMetadata = async (
  supabase: Awaited<ReturnType<typeof getServerSupabase>>,
  subscriptionId: string,
  userId: string,
  values: {
    paymentProvider?: string | null
    paymentMethod?: string | null
    providerReference?: string | null
    providerStatus?: string | null
    providerIdentifier?: string | null
    providerMessage?: string | null
    providerPaymentType?: string | null
  }
) => {
  const { error } = await supabase
    .from('subscriptions')
    .update({
      payment_provider: values.paymentProvider ?? null,
      payment_method: values.paymentMethod ?? null,
      provider_reference: values.providerReference ?? null,
      provider_status: values.providerStatus ?? null,
      provider_identifier: values.providerIdentifier ?? null,
      provider_message: values.providerMessage ?? null,
      provider_payment_type: values.providerPaymentType ?? null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', subscriptionId)
    .eq('user_id', userId)

  if (error) {
    console.warn('Skipping checkout metadata update:', error.message)
  }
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
      const referenceId = toTrimmedString(body.referenceId || body.transactionToken)
      if (!referenceId || !/^[A-Za-z0-9._:-]{6,120}$/.test(referenceId)) {
        return NextResponse.json({ error: 'Payment reference is required.' }, { status: 400 })
      }

      const { data: subData, error: subscriptionLookupError } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .eq('transaction_token', referenceId)
        .maybeSingle()

      if (subscriptionLookupError) {
        console.error('Failed to find subscription for verification:', subscriptionLookupError)
        return NextResponse.json({ error: 'Could not locate the subscription for this payment.' }, { status: 500 })
      }

      if (!subData) {
        return NextResponse.json({ error: 'No matching payment record was found.' }, { status: 404 })
      }

      const { response, payload } = await callLipila(
        config,
        `/api/v1/collections/check-status?referenceId=${encodeURIComponent(referenceId)}`,
        { method: 'GET' }
      )

      const status = toTrimmedString(payload?.status)
      const normalizedStatus = status.toUpperCase()
      const explanation = getProviderErrorMessage(payload, 'Verification completed.')

      if (!response.ok || !status) {
        await updateProviderState(supabase, subData.id, user.id, {
          providerStatus: status || null,
          providerIdentifier: toTrimmedString(payload?.identifier) || null,
          providerMessage: explanation,
          providerPaymentType: toTrimmedString(payload?.paymentType) || null,
          providerReference: toTrimmedString(payload?.referenceId) || referenceId,
          providerVerifiedAt: new Date().toISOString(),
        })

        return NextResponse.json({ error: explanation }, { status: response.status || 400 })
      }

      const isPaidStatus = PAYMENT_CONFIRMED_STATUSES.has(normalizedStatus)
      const isPendingStatus = PAYMENT_PENDING_STATUSES.has(normalizedStatus)

      await updateProviderState(supabase, subData.id, user.id, {
        providerStatus: status,
        providerIdentifier: toTrimmedString(payload?.identifier) || null,
        providerMessage: explanation,
        providerPaymentType: toTrimmedString(payload?.paymentType) || null,
        providerReference: toTrimmedString(payload?.referenceId) || referenceId,
        providerVerifiedAt: new Date().toISOString(),
      })

      if (isPaidStatus) {
        const now = new Date()
        const selectedDays = Number.isInteger(subData.selected_days) ? Number(subData.selected_days) : null
        const endDate =
          selectedDays && selectedDays >= MIN_STUDY_DAYS ? computeExpiryDate(now, selectedDays) : computeExpiryDate(now, 30)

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
            next_billing_date: null,
            recurring_enabled: false,
            recurring_status: null,
            purchase_date: now.toISOString(),
            expiry_date: endDate.toISOString(),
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
          status,
          normalizedStatus,
          subscriptionActivated: isPaidStatus,
          pending: !isPaidStatus && isPendingStatus,
          explanation,
          amount: payload?.amount ?? null,
          currency: toTrimmedString(payload?.currency) || null,
          paymentType: toTrimmedString(payload?.paymentType) || null,
          referenceId: toTrimmedString(payload?.referenceId) || referenceId,
        },
      })
    }

    const plan = normalizePlan(toTrimmedString(body.plan))
    if (!plan) {
      return NextResponse.json({ error: 'A valid one-time plan is required.' }, { status: 400 })
    }

    const paymentMethod = normalizePaymentMethod(toTrimmedString(body.paymentMethod))
    if (!paymentMethod) {
      return NextResponse.json({ error: 'Select a valid payment method.' }, { status: 400 })
    }

    const selectedDays = parseSelectedDays(body.selectedDays)
    if (!selectedDays) {
      return NextResponse.json(
        { error: `Selected days must be an integer between ${MIN_STUDY_DAYS} and ${MAX_STUDY_DAYS}.` },
        { status: 400 }
      )
    }

    const selectedCurrency = toTrimmedString(body.currency || 'USD').toUpperCase()
    if (!SUPPORTED_CURRENCIES.has(selectedCurrency)) {
      return NextResponse.json({ error: 'Unsupported currency.' }, { status: 400 })
    }

    const pricing = calculateDayPricing(selectedDays)
    const amount = pricing.finalPrice
    const customer = getCustomerInput(body.customer, user.email || '')

    if (!customer.phone) {
      return NextResponse.json({ error: 'Phone number is required.' }, { status: 400 })
    }

    if (paymentMethod === 'card') {
      if (!customer.fullName || !customer.email || !customer.address || !customer.city || !customer.postalCode || !customer.country) {
        return NextResponse.json(
          { error: 'Card checkout requires full name, email, address, city, postal code, and country.' },
          { status: 400 }
        )
      }
    }

    const callbackBaseUrl = resolveCallbackBaseUrl(new URL(request.url).origin)
    if (!callbackBaseUrl) {
      return NextResponse.json(
        { error: 'Missing valid callback base URL. Set LIPILA_CALLBACK_BASE_URL or NEXT_PUBLIC_SITE_URL.' },
        { status: 500 }
      )
    }

    const redirectBaseUrl = buildSafeCallbackUrl(body.redirectUrl, callbackBaseUrl, '/dashboard/subscription')
    const backBaseUrl = buildSafeCallbackUrl(body.backUrl, callbackBaseUrl, '/#pricing')
    const referenceId = getReferenceId()
    const callbackQuery = {
      referenceId,
      paymentMethod,
    }
    const redirectUrl = appendQueryParams(redirectBaseUrl, callbackQuery)
    const backUrl = appendQueryParams(backBaseUrl, callbackQuery)

    const { firstName, lastName } = splitCustomerName(body.customer, customer.email)
    const serviceDescription = `IELTS Prep ${selectedDays}-day access`

    const { data: newSub, error: dbError } = await supabase
      .from('subscriptions')
      .insert({
        user_id: user.id,
        plan_id: plan,
        status: 'pending',
        amount,
        currency: selectedCurrency,
        transaction_token: referenceId,
        customer_email: customer.email || user.email || null,
        recurring_enabled: false,
        recurring_status: null,
        selected_days: pricing.selectedDays,
        base_price: pricing.basePrice,
        discount_rate: pricing.discountRate,
        discount_amount: pricing.discountAmount,
        final_price: pricing.finalPrice,
        purchase_date: null,
        expiry_date: null,
      })
      .select()
      .single()

    if (dbError || !newSub?.id) {
      console.error('Failed to create pending subscription:', dbError)
      return NextResponse.json({ error: 'Database error creating subscription.' }, { status: 500 })
    }

    const requestPath = paymentMethod === 'card' ? '/api/v1/collections/card' : '/api/v1/collections/mobile-money'
    const requestBody =
      paymentMethod === 'card'
        ? {
            customerInfo: {
              firstName,
              lastName,
              phoneNumber: customer.phone,
              city: customer.city,
              country: customer.country,
              address: customer.address,
              zip: customer.postalCode,
              email: customer.email,
            },
            collectionRequest: {
              referenceId,
              amount,
              narration: serviceDescription,
              accountNumber: customer.phone,
              currency: selectedCurrency,
              backUrl,
              redirectUrl,
            },
          }
        : {
            referenceId,
            amount,
            narration: serviceDescription,
            accountNumber: customer.phone,
            currency: selectedCurrency,
            ...(customer.email ? { email: customer.email } : {}),
          }

    const { response, payload } = await callLipila(config, requestPath, {
      method: 'POST',
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      await supabase.from('subscriptions').delete().eq('id', newSub.id)

      return NextResponse.json(
        {
          error: getProviderErrorMessage(payload, 'Payment initiation failed.'),
        },
        { status: response.status || 400 }
      )
    }

    const providerStatus = toTrimmedString(payload?.status) || 'Pending'
    const providerReference = toTrimmedString(payload?.referenceId) || referenceId
    const providerIdentifier = toTrimmedString(payload?.identifier) || null
    const providerPaymentType =
      toTrimmedString(payload?.paymentType) || (paymentMethod === 'card' ? 'Card' : 'MobileMoney')
    const providerMessage = sanitizeMessage(payload?.message, 'Payment request created.')
    const paymentUrl = toTrimmedString(payload?.cardRedirectionUrl) || null

    await updateCheckoutMetadata(supabase, newSub.id, user.id, {
      paymentProvider: 'lipila',
      paymentMethod,
      providerReference,
      providerStatus,
      providerIdentifier,
      providerMessage,
      providerPaymentType,
    })

    return NextResponse.json({
      data: {
        referenceId,
        paymentMethod,
        paymentUrl,
        status: providerStatus,
        identifier: providerIdentifier,
        message: providerMessage,
      },
    })
  } catch (error: unknown) {
    console.error('Billing route error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}

