# Payment Gateway Integration Documentation (DPO Vetting)

## 1. Overview

This project is a Next.js 16.1.0 application with a server-side payment gateway integration for DPO.

- Gateway provider: DPO (3G Direct Pay)
- Primary gateway route: `POST /api/billing/lenco`
- Flow model:
1. Authenticated user initiates payment (`action: "create"`).
2. Server creates a pending subscription row in the database.
3. Server requests DPO transaction token and returns provider checkout URL.
4. User completes payment on DPO-hosted page.
5. App verifies payment via `action: "verify"` and activates the subscription.

No payment secrets are hardcoded in source. Secrets are loaded from environment variables.

## 2. Source Files (Payment-Relevant)

- API route: `src/app/api/billing/lenco/route.ts`
- Landing-page checkout client: `src/app/page.tsx`
- Subscription verification UI: `src/app/dashboard/subscription/page.tsx`
- Environment template: `.env.example`

## 3. API Route Contract

### Endpoint

- Method: `POST`
- Path: `/api/billing/lenco`
- Auth: Required (server checks authenticated user via Supabase session)
- Content-Type: `application/json`

### Action: Create Payment Token

Request body:

```json
{
  "action": "create",
  "plan": "standard",
  "currency": "USD",
  "customer": {
    "firstName": "Jane",
    "lastName": "Doe",
    "email": "jane@example.com",
    "phone": "+260971234567",
    "address": "123 Example Street",
    "city": "Lusaka",
    "postalCode": "10101",
    "country": "ZM"
  },
  "redirectUrl": "https://your-domain.com/dashboard/subscription",
  "backUrl": "https://your-domain.com/#pricing"
}
```

Behavior:

- Validates request, plan, currency, and customer fields.
- Calculates amount server-side (not trusted from client).
- Creates pending subscription record.
- Calls DPO `createToken` API via server-side XML request.
- Returns checkout URL with transaction token.

Success response:

```json
{
  "data": {
    "token": "TRANSACTION_TOKEN",
    "paymentUrl": "https://secure.3gdirectpay.com/payv3.php?ID=TRANSACTION_TOKEN"
  }
}
```

Failure response example:

```json
{
  "error": "Payment initiation failed.",
  "result": "unknown"
}
```

### Action: Verify Payment

Request body:

```json
{
  "action": "verify",
  "transactionToken": "TRANSACTION_TOKEN"
}
```

Behavior:

- Calls DPO `verifyToken` API.
- Checks transaction status against paid statuses:
  - `PAID`, `COMPLETE`, `COMPLETED`, `APPROVED`, `SUCCESS`
- On paid status:
  - Expires any existing active subscription for user.
  - Activates the matching pending subscription.
  - Sets `start_date`/`end_date` based on plan.

Success response:

```json
{
  "data": {
    "result": "000",
    "status": "PAID",
    "normalizedStatus": "PAID",
    "subscriptionActivated": true,
    "explanation": "Verification completed.",
    "amount": "9.99",
    "currency": "USD"
  }
}
```

## 4. Security Controls Implemented

The payment route was hardened to align with security best practices:

1. Secrets are env-only:
   - `DPO_COMPANY_TOKEN` and `DPO_SERVICE_TYPE` are required from environment.
   - No fallback secret values are embedded in code.

2. Server-side pricing enforcement:
   - Amount is derived from trusted plan mapping on the server.
   - Client does not control amount.

3. Strict input validation:
   - Allowed actions: `create`, `verify`
   - Allowed plans: `standard`, `premium`, `oneoff`
   - Allowed currencies: `USD`, `ZMW`
   - Email, phone, country code, and token format validation

4. Callback URL hardening:
   - Callback origin resolves from trusted env (`DPO_CALLBACK_BASE_URL` / site URL vars).
   - Local/private hosts are blocked for provider callbacks.
   - Callback URLs are rewritten to configured public origin to prevent host injection.

5. Sensitive data exposure reduction:
   - No secret values in API response payloads.
   - No provider debug internals returned to clients.
   - Generic internal error response returned on server exceptions.

6. Cache controls for provider calls:
   - DPO requests sent with `Cache-Control: no-store`.
   - `fetch(..., { cache: "no-store" })` used for provider calls.

## 5. Environment Variables

Create `.env.local` from `.env.example`:

```bash
cp .env.example .env.local
```

PowerShell alternative:

```powershell
Copy-Item .env.example .env.local
```

Required for payment:

- `DPO_COMPANY_TOKEN` (required)
- `DPO_SERVICE_TYPE` (required)
- `DPO_CALLBACK_BASE_URL` (recommended primary callback base)

Optional overrides:

- `DPO_API_URL` (default: `https://secure.3gdirectpay.com/API/v6/`)
- `DPO_CHECKOUT_BASE_URL` (default: `https://secure.3gdirectpay.com/payv3.php`)

Fallback URL candidates used for callback base resolution:

- `SITE_URL`
- `NEXT_PUBLIC_SITE_URL`
- `VERCEL_URL` (converted to `https://<VERCEL_URL>`)

Important:

- In production, callback base should be a public HTTPS domain.
- Do not commit `.env.local` or any real credentials.

## 6. Database Expectations

Payment flow uses a `subscriptions` table with fields referenced by the route:

- `id`
- `user_id`
- `plan_id`
- `status` (`pending`, `active`, `expired`)
- `amount`
- `currency`
- `transaction_token`
- `start_date`
- `end_date`
- `updated_at`

## 7. How to Run the Next.js App

Prerequisites:

- Node.js 18+ (recommended 20+)
- npm
- Valid Supabase env configuration
- DPO credentials in `.env.local`

Install dependencies:

```bash
npm install
```

Run in development:

```bash
npm run dev
```

Open:

- `http://localhost:3000`

Production build and start:

```bash
npm run build
npm run start
```

## 8. Test/Validation Commands

Lint:

```bash
npm run lint
```

Type-check:

```bash
npx tsc --noEmit
```

Unit tests:

```bash
npm test
```

## 9. Operational Notes for DPO Review

- Payment token creation and verification are server-side only.
- The checkout page is hosted by DPO.
- Subscription activation occurs only after explicit token verification.
- DPO redirects user back to `/dashboard/subscription` with `TransToken`/`TransactionToken`; UI then calls `/api/billing/lenco` with `action: "verify"`.
- The route supports secure callback base URL rewriting to prevent localhost/private callback failures and reduce callback host manipulation risk.

## 10. Recurring Route (Super Wallet)

A dedicated recurring route is available:

- `POST /api/billing/lenco/recurring`

Supported `action` values:

- `get_subscription_token`
- `pull_account`
- `get_transactions`
- `create_account`
- `add_card`
- `customer_charge_token`
- `charge_token_recurrent`
- `renew_monthly`

Monthly plan recurring model:

1. Initial checkout: `POST /api/billing/lenco` with `action: "create"`.
2. Payment verification: `POST /api/billing/lenco` with `action: "verify"`.
3. Tokenise recurring method: `POST /api/billing/lenco/recurring` with `action: "get_subscription_token"`.
4. Renewal charge + verification: `POST /api/billing/lenco/recurring` with `action: "renew_monthly"`.

This aligns with DPO tokenisation guidance: verify initial transaction, fetch subscription token, and use recurrent token charging for monthly renewals.
