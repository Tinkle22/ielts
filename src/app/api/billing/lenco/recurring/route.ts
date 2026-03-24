import { NextResponse } from 'next/server'
import { getServerSupabase } from '@/lib/adminGuard'

const DPO_DEFAULT_API_URL = 'https://secure.3gdirectpay.com/API/v6/'

const OPERATION_PATHS = {
  getSubscriptionToken: '/super-wallet-super-wallet-get-subscription-token',
  pullAccount: '/super-wallet-super-wallet-pull-account',
  getTransactions: '/super-wallet-super-wallet-get-transactions',
  createAccount: '/super-wallet-super-wallet-create-account',
  addCard: '/super-wallet-super-wallet-add-card',
  customerChargeToken: '/super-wallet-super-wallet-customer-charge-token',
  chargeTokenRecurrent: '/super-wallet-super-wallet-charge-token-recurrent',
  createToken: '/transaction-operations-create-token',
  verifyToken: '/transaction-operations-verify-transaction-token',
} as const

const PAID_STATUSES = new Set(['PAID', 'COMPLETE', 'COMPLETED', 'APPROVED', 'SUCCESS'])
const MONTHLY_PRICING = { standard: 9.99, premium: 20 } as const

type Action =
  | 'get_subscription_token'
  | 'pull_account'
  | 'get_transactions'
  | 'create_account'
  | 'add_card'
  | 'customer_charge_token'
  | 'charge_token_recurrent'
  | 'renew_monthly'

type Body = {
  action?: Action
  subscriptionId?: string
  customerEmail?: string
  customerToken?: string
  subscriptionToken?: string
  paymentToken?: string
  transactionToken?: string
  plan?: 'standard' | 'premium'
  currency?: 'USD' | 'ZMW'
  indexOfRecords?: number
  numberOfRecords?: number
  customer?: { firstName?: string; lastName?: string; email?: string }
  card?: {
    number?: string
    expiry?: string
    cvv?: string
    holderName?: string
    allowRefunds?: boolean
  }
}

type Config = {
  apiUrl: string
  companyToken: string
  serviceType: string
  callbackBaseUrl: string
  requestNames: {
    createAccount: string
    addCard: string
    getSubscriptionToken: string
    pullAccount: string
    customerChargeToken: string
    chargeTokenRecurrent: string
    getTransactions: string
  }
}

type DpoResponse = {
  ok: boolean
  status: number
  result: string | null
  explanation: string | null
  responseText: string
}

const toTrimmedString = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

const extractXmlTag = (xml: string, tag: string) => {
  const match = xml.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'i'))
  return match ? match[1].trim() : null
}

const pickXmlTag = (xml: string, tags: string[]) => {
  for (const tag of tags) {
    const value = extractXmlTag(xml, tag)
    if (value) return value
  }
  return null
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

const requireEnv = (name: string) => {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Missing required environment variable: ${name}`)
  return value
}

const sanitizeMessage = (msg: string | null | undefined, fallback: string) => {
  const cleaned = toTrimmedString(msg)
  return cleaned ? cleaned.slice(0, 240) : fallback
}

const getConfig = (): Config => {
  const callbackBaseUrl =
    process.env.DPO_CALLBACK_BASE_URL?.trim() || process.env.SITE_URL?.trim() || process.env.NEXT_PUBLIC_SITE_URL?.trim()

  if (!callbackBaseUrl) {
    throw new Error('Missing DPO callback base URL configuration')
  }

  return {
    apiUrl: process.env.DPO_API_URL?.trim() || DPO_DEFAULT_API_URL,
    companyToken: requireEnv('DPO_COMPANY_TOKEN'),
    serviceType: requireEnv('DPO_SERVICE_TYPE'),
    callbackBaseUrl,
    requestNames: {
      createAccount: process.env.DPO_SW_CREATE_ACCOUNT_REQUEST?.trim() || 'createAccount',
      addCard: process.env.DPO_SW_ADD_CARD_REQUEST?.trim() || 'addCard',
      getSubscriptionToken: process.env.DPO_SW_GET_SUBSCRIPTION_TOKEN_REQUEST?.trim() || 'getSubscriptionToken',
      pullAccount: process.env.DPO_SW_PULL_ACCOUNT_REQUEST?.trim() || 'pullAccount',
      customerChargeToken: process.env.DPO_SW_CUSTOMER_CHARGE_TOKEN_REQUEST?.trim() || 'customerChargeToken',
      chargeTokenRecurrent: process.env.DPO_SW_CHARGE_TOKEN_RECURRENT_REQUEST?.trim() || 'chargeTokenRecurrent',
      getTransactions: process.env.DPO_SW_GET_TRANSACTIONS_REQUEST?.trim() || 'SuperWalletGetTransactions',
    },
  }
}

const toServiceDate = (date = new Date()) =>
  `${date.getFullYear()}/${String(date.getMonth() + 1).padStart(2, '0')}/${String(date.getDate()).padStart(2, '0')} ${String(
    date.getHours()
  ).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`

const postDpoXml = async (config: Config, operationPath: string, xmlBody: string): Promise<DpoResponse> => {
  const targetUrl = new URL(operationPath.replace(/^\//, ''), config.apiUrl).toString()
  const response = await fetch(targetUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/xml',
      Accept: 'application/xml',
      'User-Agent': 'IELTSPrepBilling/1.0',
      'Cache-Control': 'no-store',
    },
    body: xmlBody,
    cache: 'no-store',
  })

  const responseText = await response.text()
  const result = extractXmlTag(responseText, 'Result')
  const explanation = extractXmlTag(responseText, 'ResultExplanation')

  return {
    ok: response.ok && result === '000',
    status: response.status,
    result,
    explanation,
    responseText,
  }
}

const verifyToken = async (config: Config, transactionToken: string) => {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${escapeXml(config.companyToken)}</CompanyToken>
  <Request>verifyToken</Request>
  <TransactionToken>${escapeXml(transactionToken)}</TransactionToken>
</API3G>`

  const response = await postDpoXml(config, OPERATION_PATHS.verifyToken, xml)
  const status = extractXmlTag(response.responseText, 'TransactionStatus')
  const normalizedStatus = status?.trim().toUpperCase() ?? ''

  return {
    ...response,
    transactionStatus: status,
    normalizedStatus,
    paid: PAID_STATUSES.has(normalizedStatus),
    amount: extractXmlTag(response.responseText, 'TransactionAmount'),
    currency: extractXmlTag(response.responseText, 'TransactionCurrency'),
  }
}

const createRenewalToken = async (
  config: Config,
  params: { amount: number; currency: string; plan: string; customerEmail?: string }
) => {
  const reference = `IELTSRECUR${params.plan}${Date.now()}`.replace(/[^a-zA-Z0-9]/g, '')
  const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${escapeXml(config.companyToken)}</CompanyToken>
  <Request>createToken</Request>
  <Transaction>
    <PaymentAmount>${params.amount.toFixed(2)}</PaymentAmount>
    <PaymentCurrency>${escapeXml(params.currency)}</PaymentCurrency>
    <CompanyRef>${escapeXml(reference)}</CompanyRef>
    <RedirectURL>${escapeXml(new URL('/dashboard/subscription', config.callbackBaseUrl).toString())}</RedirectURL>
    <BackURL>${escapeXml(new URL('/dashboard/subscription', config.callbackBaseUrl).toString())}</BackURL>
    <CompanyRefUnique>0</CompanyRefUnique>
    <PTL>5</PTL>
    ${params.customerEmail ? `<customerEmail>${escapeXml(params.customerEmail)}</customerEmail>` : ''}
  </Transaction>
  <Services>
    <Service>
      <ServiceType>${escapeXml(config.serviceType)}</ServiceType>
      <ServiceDescription>${escapeXml(`IELTS Prep ${params.plan} renewal`)}</ServiceDescription>
      <ServiceDate>${escapeXml(toServiceDate())}</ServiceDate>
    </Service>
  </Services>
</API3G>`

  const result = await postDpoXml(config, OPERATION_PATHS.createToken, xml)
  const token = pickXmlTag(result.responseText, ['TransToken', 'TransactionToken'])
  return { ...result, token }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Body | null
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 })
    }

    const action = body.action
    if (!action) {
      return NextResponse.json({ error: 'action is required.' }, { status: 400 })
    }

    const config = getConfig()
    const supabase = await getServerSupabase()
    const {
      data: { user },
    } = await supabase.auth.getUser()

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    if (action === 'get_subscription_token') {
      const email = toTrimmedString(body.customerEmail) || user.email || ''
      if (!email) return NextResponse.json({ error: 'customerEmail is required.' }, { status: 400 })

      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${escapeXml(config.companyToken)}</CompanyToken>
  <Request>${escapeXml(config.requestNames.getSubscriptionToken)}</Request>
  <SearchCriteria>1</SearchCriteria>
  <SearchCriteriaValue>${escapeXml(email)}</SearchCriteriaValue>
</API3G>`

      const result = await postDpoXml(config, OPERATION_PATHS.getSubscriptionToken, xml)
      if (!result.ok) {
        return NextResponse.json({ error: sanitizeMessage(result.explanation, 'Failed to fetch subscription token.') }, { status: 400 })
      }

      const subscriptionToken = pickXmlTag(result.responseText, ['SubscriptionToken', 'subscriptionToken', 'paymentToken'])
      const customerToken = pickXmlTag(result.responseText, ['customerToken', 'CustomerToken', 'customerUnq'])

      if (body.subscriptionId && subscriptionToken) {
        await supabase
          .from('subscriptions')
          .update({
            dpo_subscription_token: subscriptionToken,
            dpo_customer_token: customerToken,
            recurring_enabled: true,
            recurring_status: 'active',
            updated_at: new Date().toISOString(),
          })
          .eq('id', body.subscriptionId)
          .eq('user_id', user.id)
      }

      return NextResponse.json({ data: { subscriptionToken, customerToken, raw: result.responseText } })
    }

    if (action === 'pull_account') {
      const customerToken = toTrimmedString(body.customerToken)
      if (!customerToken) return NextResponse.json({ error: 'customerToken is required.' }, { status: 400 })

      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G><CompanyToken>${escapeXml(config.companyToken)}</CompanyToken><Request>${escapeXml(config.requestNames.pullAccount)}</Request><customerToken>${escapeXml(customerToken)}</customerToken></API3G>`
      const result = await postDpoXml(config, OPERATION_PATHS.pullAccount, xml)
      if (!result.ok) return NextResponse.json({ error: sanitizeMessage(result.explanation, 'Failed to pull account.') }, { status: 400 })

      return NextResponse.json({ data: { raw: result.responseText } })
    }

    if (action === 'get_transactions') {
      const customerToken = toTrimmedString(body.customerToken)
      if (!customerToken) return NextResponse.json({ error: 'customerToken is required.' }, { status: 400 })
      const indexOfRecords = Number.isFinite(body.indexOfRecords) ? Number(body.indexOfRecords) : 0
      const numberOfRecords = Number.isFinite(body.numberOfRecords) ? Number(body.numberOfRecords) : 25

      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G><CompanyToken>${escapeXml(config.companyToken)}</CompanyToken><Request>${escapeXml(config.requestNames.getTransactions)}</Request><customerUnq>${escapeXml(customerToken)}</customerUnq><indexOfRecords>${Math.max(0,indexOfRecords)}</indexOfRecords><numberOfRecords>${Math.min(100,Math.max(1,numberOfRecords))}</numberOfRecords></API3G>`
      const result = await postDpoXml(config, OPERATION_PATHS.getTransactions, xml)
      if (!result.ok) return NextResponse.json({ error: sanitizeMessage(result.explanation, 'Failed to fetch transactions.') }, { status: 400 })

      return NextResponse.json({ data: { raw: result.responseText } })
    }

    if (action === 'create_account' || action === 'add_card') {
      const card = body.card ?? {}
      const customer = body.customer ?? {}
      const number = toTrimmedString(card.number).replace(/\D/g, '')
      const expiry = toTrimmedString(card.expiry)
      const cvv = toTrimmedString(card.cvv).replace(/\D/g, '')
      const holderName = toTrimmedString(card.holderName) || `${toTrimmedString(customer.firstName)} ${toTrimmedString(customer.lastName)}`.trim()
      const customerToken = toTrimmedString(body.customerToken)
      if (!number || !expiry || !cvv || !holderName) return NextResponse.json({ error: 'Card details are required.' }, { status: 400 })
      if (action === 'add_card' && !customerToken) return NextResponse.json({ error: 'customerToken is required for add_card.' }, { status: 400 })

      const requestName = action === 'create_account' ? config.requestNames.createAccount : config.requestNames.addCard
      const operation = action === 'create_account' ? OPERATION_PATHS.createAccount : OPERATION_PATHS.addCard
      const xml = `<?xml version="1.0" encoding="utf-8"?>
<API3G>
  <CompanyToken>${escapeXml(config.companyToken)}</CompanyToken>
  <Request>${escapeXml(requestName)}</Request>
  ${action === 'add_card' ? `<customerToken>${escapeXml(customerToken)}</customerToken>` : ''}
  <CustomerCreditCard>${escapeXml(number)}</CustomerCreditCard>
  <CustomerExpiry>${escapeXml(expiry)}</CustomerExpiry>
  <CustomerCvv>${escapeXml(cvv)}</CustomerCvv>
  <CustomerHolderName>${escapeXml(holderName)}</CustomerHolderName>
  <CustomerAllowSWrefunds>${card.allowRefunds === false ? '0' : '1'}</CustomerAllowSWrefunds>
</API3G>`

      const result = await postDpoXml(config, operation, xml)
      if (!result.ok) return NextResponse.json({ error: sanitizeMessage(result.explanation, 'Super Wallet card operation failed.') }, { status: 400 })
      return NextResponse.json({ data: { raw: result.responseText } })
    }

    if (action === 'customer_charge_token' || action === 'charge_token_recurrent') {
      let transactionToken = toTrimmedString(body.transactionToken)
      const tokenField = action === 'charge_token_recurrent' ? toTrimmedString(body.subscriptionToken) : toTrimmedString(body.paymentToken)
      if (!tokenField) return NextResponse.json({ error: action === 'charge_token_recurrent' ? 'subscriptionToken is required.' : 'paymentToken is required.' }, { status: 400 })

      if (!transactionToken) {
        const plan = body.plan
        if (!plan || !(plan in MONTHLY_PRICING)) {
          return NextResponse.json({ error: 'transactionToken or a valid monthly plan is required.' }, { status: 400 })
        }
        const created = await createRenewalToken(config, {
          amount: MONTHLY_PRICING[plan],
          currency: toTrimmedString(body.currency || 'USD').toUpperCase(),
          plan,
          customerEmail: toTrimmedString(body.customerEmail) || user.email || undefined,
        })
        if (!created.ok || !created.token) {
          return NextResponse.json({ error: sanitizeMessage(created.explanation, 'Failed to create token for charge.') }, { status: 400 })
        }
        transactionToken = created.token
      }

      const xml = action === 'charge_token_recurrent'
        ? `<?xml version="1.0" encoding="utf-8"?><API3G><CompanyToken>${escapeXml(config.companyToken)}</CompanyToken><Request>${escapeXml(config.requestNames.chargeTokenRecurrent)}</Request><TransactionToken>${escapeXml(transactionToken)}</TransactionToken><subscriptionToken>${escapeXml(tokenField)}</subscriptionToken></API3G>`
        : `<?xml version="1.0" encoding="utf-8"?><API3G><CompanyToken>${escapeXml(config.companyToken)}</CompanyToken><Request>${escapeXml(config.requestNames.customerChargeToken)}</Request><TransactionToken>${escapeXml(transactionToken)}</TransactionToken><customerToken>${escapeXml(toTrimmedString(body.customerToken))}</customerToken><paymentToken>${escapeXml(tokenField)}</paymentToken></API3G>`

      const operation = action === 'charge_token_recurrent' ? OPERATION_PATHS.chargeTokenRecurrent : OPERATION_PATHS.customerChargeToken
      const chargeResult = await postDpoXml(config, operation, xml)
      if (!chargeResult.ok) return NextResponse.json({ error: sanitizeMessage(chargeResult.explanation, 'Charge request failed.') }, { status: 400 })

      const verification = await verifyToken(config, transactionToken)
      return NextResponse.json({ data: { transactionToken, chargeResult: chargeResult.result, verifiedPaid: verification.ok && verification.paid, verificationStatus: verification.transactionStatus, verificationRaw: verification.responseText } })
    }

    if (action === 'renew_monthly') {
      const id = toTrimmedString(body.subscriptionId)
      let query = supabase.from('subscriptions').select('*').eq('user_id', user.id).eq('status', 'active').in('plan_id', ['standard', 'premium'])
      query = id ? query.eq('id', id) : query.order('end_date', { ascending: false }).limit(1)
      const { data: sub, error } = await query.maybeSingle()
      if (error || !sub) return NextResponse.json({ error: 'No active monthly subscription found.' }, { status: 404 })

      const subscriptionToken = toTrimmedString(sub.dpo_subscription_token)
      if (!subscriptionToken) return NextResponse.json({ error: 'Subscription token missing. Run get_subscription_token first.' }, { status: 400 })

      const created = await createRenewalToken(config, {
        amount: Number(sub.amount) || MONTHLY_PRICING[sub.plan_id as 'standard' | 'premium'],
        currency: toTrimmedString(sub.currency || 'USD').toUpperCase(),
        plan: sub.plan_id,
        customerEmail: toTrimmedString(sub.customer_email) || user.email || undefined,
      })
      if (!created.ok || !created.token) return NextResponse.json({ error: sanitizeMessage(created.explanation, 'Failed to create renewal token.') }, { status: 400 })

      const recurrentXml = `<?xml version="1.0" encoding="utf-8"?><API3G><CompanyToken>${escapeXml(config.companyToken)}</CompanyToken><Request>${escapeXml(config.requestNames.chargeTokenRecurrent)}</Request><TransactionToken>${escapeXml(created.token)}</TransactionToken><subscriptionToken>${escapeXml(subscriptionToken)}</subscriptionToken></API3G>`
      const recurrent = await postDpoXml(config, OPERATION_PATHS.chargeTokenRecurrent, recurrentXml)
      const verification = await verifyToken(config, created.token)
      const now = new Date()

      if (verification.ok && verification.paid) {
        const baseline = sub.end_date ? new Date(sub.end_date) : now
        const next = new Date(baseline > now ? baseline : now)
        next.setMonth(next.getMonth() + 1)
        await supabase.from('subscriptions').update({ end_date: next.toISOString(), next_billing_date: next.toISOString(), recurring_status: 'active', recurring_enabled: true, dpo_last_transaction_token: created.token, dpo_last_result_code: verification.result, dpo_last_result_explanation: sanitizeMessage(verification.explanation, 'Renewal successful'), last_billing_attempt_at: now.toISOString(), updated_at: now.toISOString() }).eq('id', sub.id).eq('user_id', user.id)
        return NextResponse.json({ data: { renewed: true, nextBillingDate: next.toISOString(), transactionToken: created.token, recurrentResult: recurrent.result, verificationStatus: verification.transactionStatus } })
      }

      await supabase.from('subscriptions').update({ recurring_status: 'renewal_failed', recurring_enabled: true, renewal_attempts: Number(sub.renewal_attempts || 0) + 1, dpo_last_transaction_token: created.token, dpo_last_result_code: verification.result, dpo_last_result_explanation: sanitizeMessage(verification.explanation, 'Renewal failed'), last_billing_attempt_at: now.toISOString(), updated_at: now.toISOString() }).eq('id', sub.id).eq('user_id', user.id)

      return NextResponse.json({ data: { renewed: false, transactionToken: created.token, recurrentResult: recurrent.result, verificationStatus: verification.transactionStatus, verificationExplanation: sanitizeMessage(verification.explanation, 'Verification failed.') } }, { status: 400 })
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 })
  } catch (error: unknown) {
    console.error('Recurring billing route error:', error)
    return NextResponse.json({ error: 'Internal Server Error' }, { status: 500 })
  }
}
