import { errorResponse, handleCors, jsonResponse } from '../_shared/cors.ts'
import { clientIp, rateLimit } from '../_shared/rateLimit.ts'
import { requireUser } from '../_shared/supabase.ts'

const DPO_DEFAULT_API_URL = 'https://secure.3gdirectpay.com/API/v6/'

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

const extractXmlTag = (xml: string, tag: string) => {
  const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i'))
  return match ? match[1].trim() : null
}

Deno.serve(async (req) => {
  const cors = handleCors(req)
  if (cors) return cors
  if (req.method !== 'POST') return errorResponse('Method not allowed', 405)

  const auth = await requireUser(req)
  if (!auth.ok) return auth.response

  const ip = clientIp(req)
  if (!rateLimit(`billing-dpo:${auth.user.id}:${ip}`, 25)) {
    return errorResponse('Rate limit exceeded', 429)
  }

  try {
    const companyToken = Deno.env.get('DPO_COMPANY_TOKEN')?.trim()
    const serviceType = Deno.env.get('DPO_SERVICE_TYPE')?.trim()
    if (!companyToken || !serviceType) {
      return errorResponse('DPO billing is not configured.', 500)
    }

    const apiUrl = Deno.env.get('DPO_API_URL')?.trim() || DPO_DEFAULT_API_URL
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null
    if (!body?.action) return errorResponse('action is required', 400)

    const action = String(body.action)
    const customer = (body.customer as Record<string, string>) || {}
    const plan = String(body.plan || 'standard')
    const currency = String(body.currency || 'USD')
    const amount = plan === 'premium' ? 20 : 9.99

    // Minimal recurrent charge flow + verify helpers for mobile parity
    if (action === 'renew_monthly' || action === 'charge_token_recurrent') {
      const subscriptionToken = String(body.subscriptionToken || body.paymentToken || '')
      if (!subscriptionToken) return errorResponse('subscriptionToken is required', 400)

      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${escapeXml(companyToken)}</CompanyToken>
  <Request>chargeTokenRecurrent</Request>
  <TransactionToken>${escapeXml(subscriptionToken)}</TransactionToken>
  <PaymentAmount>${amount}</PaymentAmount>
  <PaymentCurrency>${escapeXml(currency)}</PaymentCurrency>
</API3G>`

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/xml' },
        body: xml,
      })
      const responseText = await response.text()
      const result = extractXmlTag(responseText, 'Result')
      const explanation = extractXmlTag(responseText, 'ResultExplanation')

      if (result === '000' || /PAID|COMPLETE|SUCCESS/i.test(explanation || '')) {
        const now = new Date()
        const end = new Date(now)
        end.setDate(end.getDate() + 30)
        await auth.supabase.from('subscriptions').insert({
          user_id: auth.user.id,
          plan_id: plan,
          status: 'active',
          amount,
          currency,
          start_date: now.toISOString(),
          end_date: end.toISOString(),
          purchase_date: now.toISOString(),
          expiry_date: end.toISOString(),
          selected_days: 30,
          recurring_enabled: true,
          recurring_status: 'active',
          payment_provider: 'dpo',
        })
      }

      return jsonResponse({
        data: {
          ok: response.ok,
          result,
          explanation,
          responseText: responseText.slice(0, 2000),
        },
      })
    }

    if (action === 'create_account' || action === 'get_subscription_token' || action === 'add_card') {
      const requestName =
        action === 'create_account'
          ? Deno.env.get('DPO_SW_CREATE_ACCOUNT_REQUEST') || 'createAccount'
          : action === 'add_card'
          ? Deno.env.get('DPO_SW_ADD_CARD_REQUEST') || 'addCard'
          : Deno.env.get('DPO_SW_GET_SUBSCRIPTION_TOKEN_REQUEST') || 'getSubscriptionToken'

      const email = escapeXml(customer.email || auth.user.email || '')
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${escapeXml(companyToken)}</CompanyToken>
  <Request>${escapeXml(requestName)}</Request>
  <CustomerEmail>${email}</CustomerEmail>
  <CustomerFirstName>${escapeXml(customer.firstName || 'Customer')}</CustomerFirstName>
  <CustomerLastName>${escapeXml(customer.lastName || 'User')}</CustomerLastName>
  <PaymentAmount>${amount}</PaymentAmount>
  <PaymentCurrency>${escapeXml(currency)}</PaymentCurrency>
  <ServiceType>${escapeXml(serviceType)}</ServiceType>
</API3G>`

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/xml' },
        body: xml,
      })
      const responseText = await response.text()
      return jsonResponse({
        data: {
          ok: response.ok,
          result: extractXmlTag(responseText, 'Result'),
          explanation: extractXmlTag(responseText, 'ResultExplanation'),
          subscriptionToken: extractXmlTag(responseText, 'SubscriptionToken'),
          customerToken: extractXmlTag(responseText, 'CustomerToken'),
          responseText: responseText.slice(0, 2000),
        },
      })
    }

    return errorResponse(`Unsupported DPO action: ${action}`, 400)
  } catch (error) {
    console.error('DPO billing error', error)
    const message = error instanceof Error ? error.message : 'Internal Server Error'
    return errorResponse(message, 500)
  }
})
