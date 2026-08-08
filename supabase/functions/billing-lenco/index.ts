import { calculateDayPricing, computeExpiryDate, MAX_STUDY_DAYS, MIN_STUDY_DAYS } from '../_shared/dayPricing.ts'
import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts'
import { clientIp, rateLimit } from '../_shared/rateLimit.ts'
import { requireUser } from '../_shared/supabase.ts'

const LIPILA_DEFAULT_API_BASE_URL = 'https://blz.lipila.io'
const PAYMENT_CONFIRMED_STATUSES = new Set(['SUCCESSFUL', 'SUCCESS', 'PAID', 'COMPLETE', 'COMPLETED', 'APPROVED'])
const PAYMENT_PENDING_STATUSES = new Set(['PENDING', 'PROCESSING', 'IN_PROGRESS', 'INITIATED'])
const SUPPORTED_CURRENCIES = new Set(['USD', 'ZMW'])

const toTrimmedString = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

const sanitizeMessage = (message: string | null | undefined, fallback: string) => {
  const cleaned = toTrimmedString(message)
  if (!cleaned) return fallback
  return cleaned.slice(0, 240)
}

function getBillingConfig() {
  const apiKey = Deno.env.get('LIPILA_API_KEY')?.trim()
  if (!apiKey) throw new Error('Missing required environment variable: LIPILA_API_KEY')
  return {
    apiBaseUrl: Deno.env.get('LIPILA_API_BASE_URL')?.trim() || LIPILA_DEFAULT_API_BASE_URL,
    apiKey,
  }
}

async function callLipila(config: { apiBaseUrl: string; apiKey: string }, path: string, init: RequestInit) {
  const url = new URL(path, config.apiBaseUrl).toString()
  const response = await fetch(url, {
    ...init,
    headers: {
      accept: 'application/json',
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      ...(init.headers as Record<string, string> | undefined),
    },
  })
  const payload = (await response.json().catch(() => null)) as Record<string, unknown> | null
  return { response, payload }
}

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405)

  const auth = await requireUser(req)
  if (!auth.ok) return auth.response

  const ip = clientIp(req)
  if (!rateLimit(`billing:${auth.user.id}:${ip}`, 25)) {
    return errorResponse('Rate limit exceeded', 429)
  }

  try {
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!body) return errorResponse('Invalid request payload.', 400)
    const action = body.action
    if (action !== 'create' && action !== 'verify' && action !== 'cancel') {
      return errorResponse('Unsupported billing action.', 400)
    }

    const config = getBillingConfig()
    const supabase = auth.supabase
    const user = auth.user

    if (action === 'cancel') {
      const { data: sub } = await supabase
        .from('subscriptions')
        .select('id, end_date, cancel_at_period_end')
        .eq('user_id', user.id)
        .eq('status', 'active')
        .gt('end_date', new Date().toISOString())
        .order('end_date', { ascending: false })
        .limit(1)
        .maybeSingle()

      if (!sub) return errorResponse('No active subscription found to cancel.', 404)
      if (sub.cancel_at_period_end) {
        return jsonResponse({ data: { alreadyCancelled: true, endDate: sub.end_date } })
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

      if (cancelError) return errorResponse('Failed to schedule cancellation.', 500)
      return jsonResponse({ data: { cancelled: true, endDate: sub.end_date } })
    }

    if (action === 'verify') {
      const referenceId = toTrimmedString(body.referenceId || body.transactionToken)
      if (!referenceId) return errorResponse('Payment reference is required.', 400)

      const { data: subData } = await supabase
        .from('subscriptions')
        .select('*')
        .eq('user_id', user.id)
        .eq('transaction_token', referenceId)
        .maybeSingle()

      if (!subData) return errorResponse('No matching payment record was found.', 404)

      const { response, payload } = await callLipila(
        config,
        `/api/v1/collections/check-status?referenceId=${encodeURIComponent(referenceId)}`,
        { method: 'GET' },
      )

      const status = toTrimmedString(payload?.status)
      const normalizedStatus = status.toUpperCase()
      const explanation = sanitizeMessage(
        (payload?.message as string) || (payload?.error as string),
        'Verification completed.',
      )

      if (!response.ok || !status) {
        return jsonResponse({ error: explanation }, response.status || 400)
      }

      const isPaidStatus = PAYMENT_CONFIRMED_STATUSES.has(normalizedStatus)
      const isPendingStatus = PAYMENT_PENDING_STATUSES.has(normalizedStatus)

      await supabase
        .from('subscriptions')
        .update({
          provider_status: status,
          provider_message: explanation,
          provider_verified_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        })
        .eq('id', subData.id)
        .eq('user_id', user.id)

      if (isPaidStatus) {
        const now = new Date()
        const selectedDays = Number.isInteger(subData.selected_days) ? Number(subData.selected_days) : 30
        const endDate = computeExpiryDate(now, selectedDays)

        await supabase
          .from('subscriptions')
          .update({
            status: 'expired',
            end_date: now.toISOString(),
            updated_at: now.toISOString(),
          })
          .eq('user_id', user.id)
          .eq('status', 'active')
          .neq('id', subData.id)

        await supabase
          .from('subscriptions')
          .update({
            status: 'active',
            start_date: now.toISOString(),
            end_date: endDate.toISOString(),
            updated_at: now.toISOString(),
            purchase_date: now.toISOString(),
            expiry_date: endDate.toISOString(),
            recurring_enabled: false,
          })
          .eq('id', subData.id)
          .eq('user_id', user.id)
      }

      return jsonResponse({
        data: {
          status,
          normalizedStatus,
          subscriptionActivated: isPaidStatus,
          pending: !isPaidStatus && isPendingStatus,
          explanation,
          referenceId,
        },
      })
    }

    // create
    const plan = toTrimmedString(body.plan).toLowerCase()
    if (plan !== 'oneoff') return errorResponse('A valid one-time plan is required.', 400)

    const paymentMethodRaw = toTrimmedString(body.paymentMethod).toLowerCase().replace('-', '_')
    const paymentMethod =
      paymentMethodRaw === 'mobile_money' || paymentMethodRaw === 'card' ? paymentMethodRaw : null
    if (!paymentMethod) return errorResponse('Select a valid payment method.', 400)

    const selectedDaysRaw = Number(body.selectedDays)
    if (
      !Number.isInteger(selectedDaysRaw) ||
      selectedDaysRaw < MIN_STUDY_DAYS ||
      selectedDaysRaw > MAX_STUDY_DAYS
    ) {
      return errorResponse(
        `Selected days must be an integer between ${MIN_STUDY_DAYS} and ${MAX_STUDY_DAYS}.`,
        400,
      )
    }

    const selectedCurrency = toTrimmedString(body.currency || 'USD').toUpperCase()
    if (!SUPPORTED_CURRENCIES.has(selectedCurrency)) return errorResponse('Unsupported currency.', 400)

    const pricing = calculateDayPricing(selectedDaysRaw)
    const customer = (body.customer as Record<string, string>) || {}
    const phone = toTrimmedString(customer.phone)
    const email = toTrimmedString(customer.email) || user.email || ''
    if (!phone) return errorResponse('Phone number is required.', 400)

    const referenceId = `IELTS${Date.now()}${Math.floor(Math.random() * 1000)}`.replace(/[^a-zA-Z0-9]/g, '')
    const callbackBase =
      Deno.env.get('LIPILA_CALLBACK_BASE_URL') ||
      Deno.env.get('SITE_URL') ||
      Deno.env.get('NEXT_PUBLIC_SITE_URL') ||
      'https://ieltsprep.digital'

    const redirectUrl =
      toTrimmedString(body.redirectUrl) ||
      `${callbackBase.replace(/\/$/, '')}/dashboard/subscription?referenceId=${referenceId}`
    const backUrl =
      toTrimmedString(body.backUrl) || `${callbackBase.replace(/\/$/, '')}/#pricing?referenceId=${referenceId}`

    const { data: newSub, error: dbError } = await supabase
      .from('subscriptions')
      .insert({
        user_id: user.id,
        plan_id: plan,
        status: 'pending',
        amount: pricing.finalPrice,
        currency: selectedCurrency,
        transaction_token: referenceId,
        customer_email: email || null,
        selected_days: pricing.selectedDays,
        base_price: pricing.basePrice,
        discount_rate: pricing.discountRate,
        discount_amount: pricing.discountAmount,
        final_price: pricing.finalPrice,
      })
      .select()
      .single()

    if (dbError || !newSub?.id) {
      console.error('Failed to create pending subscription:', dbError)
      return errorResponse('Database error creating subscription.', 500)
    }

    const fullName = toTrimmedString(customer.fullName) || email.split('@')[0] || 'Customer'
    const nameParts = fullName.split(/\s+/).filter(Boolean)
    const firstName = toTrimmedString(customer.firstName) || nameParts[0] || 'Customer'
    const lastName = toTrimmedString(customer.lastName) || nameParts.slice(1).join(' ') || 'Customer'

    const requestPath = paymentMethod === 'card' ? '/api/v1/collections/card' : '/api/v1/collections/mobile-money'
    const requestBody =
      paymentMethod === 'card'
        ? {
            customerInfo: {
              firstName,
              lastName,
              phoneNumber: phone,
              city: customer.city || '',
              country: (customer.country || 'ZM').toUpperCase(),
              address: customer.address || '',
              zip: customer.postalCode || '',
              email,
            },
            collectionRequest: {
              referenceId,
              amount: pricing.finalPrice,
              narration: `IELTS Prep ${pricing.selectedDays}-day access`,
              accountNumber: phone,
              currency: selectedCurrency,
              backUrl,
              redirectUrl,
            },
          }
        : {
            referenceId,
            amount: pricing.finalPrice,
            narration: `IELTS Prep ${pricing.selectedDays}-day access`,
            accountNumber: phone,
            currency: selectedCurrency,
            ...(email ? { email } : {}),
          }

    const { response, payload } = await callLipila(config, requestPath, {
      method: 'POST',
      body: JSON.stringify(requestBody),
    })

    if (!response.ok) {
      await supabase.from('subscriptions').delete().eq('id', newSub.id)
      return jsonResponse(
        {
          error: sanitizeMessage(
            (payload?.message as string) || (payload?.error as string),
            'Payment initiation failed.',
          ),
        },
        response.status || 400,
      )
    }

    const paymentUrl = toTrimmedString(payload?.cardRedirectionUrl) || null
    await supabase
      .from('subscriptions')
      .update({
        payment_provider: 'lipila',
        payment_method: paymentMethod,
        provider_reference: toTrimmedString(payload?.referenceId) || referenceId,
        provider_status: toTrimmedString(payload?.status) || 'Pending',
        updated_at: new Date().toISOString(),
      })
      .eq('id', newSub.id)

    return jsonResponse({
      data: {
        referenceId,
        paymentMethod,
        paymentUrl,
        status: toTrimmedString(payload?.status) || 'Pending',
        message: sanitizeMessage(payload?.message as string, 'Payment request created.'),
      },
    })
  } catch (error) {
    console.error('Billing route error:', error)
    const message = error instanceof Error ? error.message : 'Internal Server Error'
    return errorResponse(message, 500)
  }
})
