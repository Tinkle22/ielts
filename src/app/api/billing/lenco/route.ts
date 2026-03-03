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
      if (!verifyResponse.ok || !result || result !== '000') {
        return NextResponse.json({ error: explanation ?? 'Verification failed.' }, { status: 400 })
      }
      return NextResponse.json({ data: { result, status, explanation } })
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

    const referenceBase = `IELTS${Date.now()}`
    const reference = referenceBase.replace(/[^a-zA-Z0-9]/g, '')
    const serviceDescription = plan ? `IELTS Prep ${plan} plan` : 'IELTS Prep subscription'
    const now = new Date()
    const serviceDate = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(
      now.getDate()
    ).padStart(2, '0')}`
    const normalizedPhone = customer.phone.replace(/\D/g, '')
    const countryCode = customer.country.trim().toUpperCase()
    const postalCode = customer.postalCode.trim()
    const state = customer.state?.trim() ?? ''
    if (countryCode.length !== 2) {
      return NextResponse.json({ error: 'Country code must be 2 letters.' }, { status: 400 })
    }
    const createXml = `<?xml version="1.0" encoding="utf-8"?><API3G><Request>createToken</Request><CompanyToken>${escapeXml(
      companyToken
    )}</CompanyToken><ServiceType>${escapeXml(serviceType)}</ServiceType><PaymentAmount>${amount.toFixed(
      2
    )}</PaymentAmount><PaymentCurrency>${escapeXml(
      selectedCurrency
    )}</PaymentCurrency><CompanyRef>${escapeXml(
      reference
    )}</CompanyRef><CompanyRefUnique>0</CompanyRefUnique><RedirectURL>${escapeXml(
      redirectUrl
    )}</RedirectURL><BackURL>${escapeXml(
      backUrl ?? redirectUrl
    )}</BackURL><ServiceDescription>${escapeXml(
      serviceDescription
    )}</ServiceDescription><ServiceDate>${escapeXml(
      serviceDate
    )}</ServiceDate><CustomerFirstName>${escapeXml(
      customer.firstName
    )}</CustomerFirstName><CustomerLastName>${escapeXml(
      customer.lastName
    )}</CustomerLastName><CustomerEmail>${escapeXml(
      customer.email
    )}</CustomerEmail><CustomerPhone>${escapeXml(
      normalizedPhone
    )}</CustomerPhone><CustomerAddress>${escapeXml(
      customer.address
    )}</CustomerAddress><CustomerCity>${escapeXml(
      customer.city
    )}</CustomerCity><CustomerState>${escapeXml(
      state
    )}</CustomerState><CustomerZip>${escapeXml(
      postalCode
    )}</CustomerZip><CustomerCountry>${escapeXml(countryCode)}</CustomerCountry></API3G>`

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

    const paymentUrl = `https://secure.3gdirectpay.com/payv3.php?ID=${token}`
    return NextResponse.json({ data: { token, paymentUrl } })
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Internal Server Error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
