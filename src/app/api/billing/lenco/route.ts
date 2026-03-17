import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/adminGuard'

const extractXmlTag = (xml: string, tag: string) => {
  const regex = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i')
  const match = xml.match(regex)
  return match ? match[1].trim() : null
}

const escapeXml = (value: string) =>
  value.replace(/[<>&'"]/g, (char) => {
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
    const { action, amount, currency, plan, customer, redirectUrl, backUrl, transactionToken } = body as {
      action?: 'create' | 'verify'
      amount?: number
      currency?: 'USD' | 'ZMW'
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

    const companyToken = process.env.DPO_COMPANY_TOKEN ?? 'B3F59BE7-0756-420E-BB88-1D98E7A6B040'
    const serviceType = process.env.DPO_SERVICE_TYPE ?? '54841'

    if (action === 'verify') {
      if (!transactionToken) {
        return NextResponse.json({ error: 'Transaction token is required.' }, { status: 400 })
      }
      const verifyXml = `<?xml version="1.0" encoding="utf-8"?><API3G><Request>verifyToken</Request><CompanyToken>${escapeXml(
        companyToken
      )}</CompanyToken><TransactionToken>${escapeXml(transactionToken)}</TransactionToken></API3G>`
      const verifyResponse = await fetch('https://secure.3gdirectpay.com/API/v6/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/xml' },
        body: verifyXml,
      })
      const verifyText = await verifyResponse.text()
      const result = extractXmlTag(verifyText, 'Result')
      const explanation = extractXmlTag(verifyText, 'ResultExplanation')
      const status = extractXmlTag(verifyText, 'TransactionStatus')
      const transactionAmount = extractXmlTag(verifyText, 'TransactionAmount')
      const transactionCurrency = extractXmlTag(verifyText, 'TransactionCurrency')
      const companyRef = extractXmlTag(verifyText, 'CompanyRef') // e.g., 'IELTSfree...'

      if (!verifyResponse.ok || !result || result !== '000') {
        return NextResponse.json({ error: explanation ?? 'Verification failed.' }, { status: 400 })
      }

      // If PAID, update subscription in DB
      if (status === 'PAID') {
        // Calculate subscription end date based on plan
        // Get the subscription to know the plan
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

        if (subData) {
          const now = new Date()
          const endDate = new Date(now)
          
          if (subData.plan_id === 'standard' || subData.plan_id === 'premium') {
             // Monthly
             endDate.setMonth(endDate.getMonth() + 1)
          } else if (subData.plan_id === 'oneoff') {
             // 3 months
             endDate.setMonth(endDate.getMonth() + 3)
          }

          // Ensure this becomes the single active subscription for the user.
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

          const { error: updateError } = await supabase.from('subscriptions').update({
            status: 'active',
            start_date: now.toISOString(),
            end_date: endDate.toISOString(),
            updated_at: now.toISOString()
          }).eq('id', subData.id)

          if (updateError) {
             console.error("Failed to update subscription after payment:", updateError)
             return NextResponse.json({ error: 'Payment was confirmed, but activating the subscription failed.' }, { status: 500 })
          }
        } else {
             console.error("No pending subscription found for token:", transactionToken)
             return NextResponse.json({ error: 'Payment was verified, but no matching subscription record was found.' }, { status: 404 })
        }
      }

      return NextResponse.json({ data: { result, status, explanation, amount: transactionAmount, currency: transactionCurrency } })
    }

    if (!amount || amount <= 0) {
      return NextResponse.json({ error: 'Amount must be greater than 0.' }, { status: 400 })
    }
    if (!customer?.firstName || !customer?.lastName || !customer?.email || !customer?.phone) {
      return NextResponse.json({ error: 'Customer details are required.' }, { status: 400 })
    }
    if (!customer.address || !customer.city || !customer.postalCode || !customer.country) {
      return NextResponse.json({ error: 'Customer address details are required.' }, { status: 400 })
    }
    if (!redirectUrl) {
      return NextResponse.json({ error: 'Redirect URL is required.' }, { status: 400 })
    }

    const selectedCurrency = currency || 'USD'
    if (!['USD', 'ZMW'].includes(selectedCurrency)) {
      return NextResponse.json({ error: 'Unsupported currency.' }, { status: 400 })
    }
    if (amount < 1) {
      return NextResponse.json({ error: 'Amount must be at least 1.' }, { status: 400 })
    }

    // Create a pending subscription record first
    const reference = `IELTS${plan}${Date.now()}`.replace(/[^a-zA-Z0-9]/g, '')
    
    // Store pending subscription and get its ID
    const { data: newSub, error: dbError } = await supabase.from('subscriptions').insert({
      user_id: user.id,
      plan_id: plan,
      status: 'pending',
      amount: amount,
      currency: selectedCurrency,
      transaction_token: 'pending', // Will update with actual token after DPO response
    }).select().single()

    if (dbError) {
      console.error('Failed to create pending subscription:', dbError)
      return NextResponse.json({ error: 'Database error creating subscription.' }, { status: 500 })
    }

    const serviceDescription = plan ? `IELTS Prep ${plan} plan` : 'IELTS Prep subscription'
    const now = new Date()
    const serviceDate = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(
      now.getDate()
    ).padStart(2, '0')} ${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    const normalizedPhone = customer.phone.replace(/\D/g, '')
    const countryCode = customer.country.trim().toUpperCase()
    const postalCode = customer.postalCode.trim()
    const state = customer.state?.trim() ?? ''
    if (countryCode.length !== 2) {
      return NextResponse.json({ error: 'Country code must be 2 letters.' }, { status: 400 })
    }
    const createXml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${escapeXml(companyToken)}</CompanyToken>
  <Request>createToken</Request>
  <Transaction>
    <PaymentAmount>${amount.toFixed(2)}</PaymentAmount>
    <PaymentCurrency>${escapeXml(selectedCurrency)}</PaymentCurrency>
    <CompanyRef>${escapeXml(reference)}</CompanyRef>
    <RedirectURL>${escapeXml(redirectUrl)}</RedirectURL>
    <BackURL>${escapeXml(backUrl ?? redirectUrl)}</BackURL>
    <CompanyRefUnique>0</CompanyRefUnique>
    <PTL>5</PTL>
  </Transaction>
  <Services>
    <Service>
      <ServiceType>${escapeXml(serviceType)}</ServiceType>
      <ServiceDescription>${escapeXml(serviceDescription)}</ServiceDescription>
      <ServiceDate>${escapeXml(serviceDate)}</ServiceDate>
    </Service>
  </Services>
</API3G>`

    const response = await fetch('https://secure.3gdirectpay.com/API/v6/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/xml', Accept: 'application/xml' },
      body: createXml,
    })
    const responseText = await response.text()
    const result = extractXmlTag(responseText, 'Result')
    const explanation = extractXmlTag(responseText, 'ResultExplanation')
    const token = extractXmlTag(responseText, 'TransToken') ?? extractXmlTag(responseText, 'TransactionToken')

    if (!response.ok || !result || result !== '000' || !token) {
      // Clean up pending subscription on failure
      await supabase.from('subscriptions').delete().eq('transaction_token', 'pending').eq('user_id', user.id)
      
      return NextResponse.json(
        {
          error: explanation ?? 'Payment initiation failed.',
          result: result ?? 'unknown',
          response: responseText.slice(0, 1000),
          debug: {
            serviceType,
            currency: selectedCurrency,
            amount: amount.toFixed(2),
            companyRef: reference,
            serviceDate,
            countryCode,
            phoneLength: normalizedPhone.length,
          },
        },
        { status: 400 }
      )
    }

    // Update pending subscription with real token
    if (newSub?.id) {
      await supabase
        .from('subscriptions')
        .update({ transaction_token: token })
        .eq('id', newSub.id)
    }

    const paymentUrl = `https://secure.3gdirectpay.com/payv3.php?ID=${token}`
    return NextResponse.json({ data: { token, paymentUrl } })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}

