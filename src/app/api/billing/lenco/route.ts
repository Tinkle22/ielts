import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/adminGuard'

type LencoResponse = {
  status: boolean
  message: string
  data?: Record<string, unknown>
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

    const body = await request.json()
    const { amount, currency, phone, operator, country, plan, method, card, billing, customer, email, redirectUrl } =
      body as {
        amount?: number
        currency?: 'USD' | 'ZMW'
        phone?: string
        operator?: 'mtn' | 'airtel'
        country?: 'zm' | 'mw'
        plan?: string
        method?: 'mobile-money' | 'card'
        email?: string
        redirectUrl?: string
        card?: {
          number?: string
          expiryMonth?: string
          expiryYear?: string
          cvv?: string
        }
        billing?: {
          streetAddress?: string
          city?: string
          state?: string
          postalCode?: string
          country?: string
        }
        customer?: {
          firstName?: string
          lastName?: string
        }
      }

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than 0.' }, { status: 400 })
    }
    const selectedCurrency = currency || 'USD'
    let amountInUsd = amount
    if (selectedCurrency !== 'USD') {
      const fxResponse = await fetch(
        `https://api.exchangerate.host/convert?from=${selectedCurrency}&to=USD&amount=${amount}`
      )
      const fxPayload = (await fxResponse.json()) as { result?: number }
      if (!fxResponse.ok || typeof fxPayload.result !== 'number' || !Number.isFinite(fxPayload.result)) {
        return NextResponse.json({ error: 'Unable to convert currency to USD.' }, { status: 400 })
      }
      amountInUsd = fxPayload.result
    }
    if (amountInUsd < 1) {
      return NextResponse.json({ error: 'Amount must be at least $1.' }, { status: 400 })
    }
    const selectedMethod = method ?? 'mobile-money'
    if (selectedMethod === 'mobile-money') {
      if (!phone || !operator || !country) {
        return NextResponse.json({ error: 'Phone, operator, and country are required.' }, { status: 400 })
      }
    }
    if (selectedMethod === 'card') {
      if (!email || !customer?.firstName || !customer?.lastName) {
        return NextResponse.json({ error: 'Customer name and email are required.' }, { status: 400 })
      }
      if (!card?.number || !card?.expiryMonth || !card?.expiryYear || !card?.cvv) {
        return NextResponse.json({ error: 'Card details are required.' }, { status: 400 })
      }
      if (!billing?.streetAddress || !billing?.city || !billing?.postalCode || !billing?.country) {
        return NextResponse.json({ error: 'Billing address is required.' }, { status: 400 })
      }
    }

    const apiKey = process.env.LENCO_SECRET_KEY
    if (!apiKey) {
      return NextResponse.json({ error: 'Lenco API key is not configured.' }, { status: 500 })
    }

    const reference = `ielts_${plan ?? 'plan'}_${user.id}_${Date.now()}`
    const endpoint =
      selectedMethod === 'card'
        ? 'https://api.lenco.co/access/v2/collections/card'
        : 'https://api.lenco.co/access/v2/collections/mobile-money'
    const payload =
      selectedMethod === 'card'
        ? {
            amount: amountInUsd.toFixed(2),
            currency: 'USD',
            bearer: 'customer',
            reference,
            email,
            customer: {
              firstName: customer?.firstName,
              lastName: customer?.lastName,
            },
            billing: {
              streetAddress: billing?.streetAddress,
              city: billing?.city,
              state: billing?.state,
              postalCode: billing?.postalCode,
              country: billing?.country,
            },
            card: {
              number: card?.number,
              expiryMonth: card?.expiryMonth,
              expiryYear: card?.expiryYear,
              cvv: card?.cvv,
            },
            redirectUrl,
          }
        : {
            amount: amountInUsd.toFixed(2),
            currency: 'USD',
            phone,
            operator,
            country,
            bearer: 'customer',
            reference,
            metadata: { plan, user_id: user.id },
          }

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    const data = (await response.json()) as LencoResponse
    if (!response.ok || data.status === false) {
      const message = data?.message || 'Payment initiation failed.'
      return NextResponse.json({ error: message }, { status: 400 })
    }

    return NextResponse.json({ data: data.data ?? {} })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
