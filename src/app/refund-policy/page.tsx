import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Refund Policy',
  description:
    'Understand IELTS PREP\'s refund policy, eligibility criteria, and how to request a refund for your purchase.',
  alternates: {
    canonical: '/refund-policy',
  },
}

const lastUpdated = 'May 13, 2025'

export default function RefundPolicyPage() {
  return (
    <div className="min-h-screen bg-white font-sans text-slate-900">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-white/80 backdrop-blur-xl border-b border-slate-100">
        <div className="container mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 hover:opacity-80 transition-opacity">
            <div className="w-7 h-7 bg-primary rounded-lg flex items-center justify-center text-white text-xs font-bold">
              IP
            </div>
            <span className="font-bold text-lg tracking-tight text-slate-900">IELTS PREP</span>
          </Link>
          <Link
            href="/"
            className="text-sm font-medium text-slate-500 hover:text-primary transition-colors"
          >
            ← Back to Home
          </Link>
        </div>
      </header>

      {/* Hero Banner */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-emerald-950 to-teal-900 py-16 px-6">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,rgba(16,185,129,0.25),transparent_60%)]" />
        <div className="container mx-auto max-w-3xl relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-semibold mb-5 uppercase tracking-wide">
            Legal
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">Refund Policy</h1>
          <p className="text-emerald-200 text-base">
            Last updated: <time dateTime="2025-05-13">{lastUpdated}</time>
          </p>
        </div>
      </div>

      {/* Content */}
      <main className="container mx-auto max-w-3xl px-6 py-14">
        <div className="prose prose-slate prose-lg max-w-none">
          <p className="lead text-slate-600 text-lg leading-relaxed">
            We want you to be completely satisfied with IELTS PREP. This Refund Policy outlines your
            rights and our procedures regarding refunds for purchases made on the Platform.
          </p>

          {/* Quick summary card */}
          <div className="not-prose bg-emerald-50 border border-emerald-200 rounded-2xl p-6 my-8">
            <h2 className="text-base font-bold text-emerald-800 mb-3 flex items-center gap-2">
              <svg className="w-5 h-5 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Summary
            </h2>
            <ul className="space-y-2 text-sm text-emerald-700 list-none m-0 p-0">
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold mt-0.5">✓</span>
                Full refund within <strong>7 days</strong> of purchase if you have used fewer than 3 AI sessions.
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-500 font-bold mt-0.5">✓</span>
                Refund requests processed within <strong>5–10 business days</strong>.
              </li>
              <li className="flex items-start gap-2">
                <span className="text-red-500 font-bold mt-0.5">✗</span>
                Refunds not available after the 7-day window or after 3+ sessions have been used.
              </li>
            </ul>
          </div>

          <Section title="1. Eligibility for a Refund">
            <p>You are eligible for a full refund if <strong>all</strong> of the following conditions are met:</p>
            <ul>
              <li>Your refund request is submitted within <strong>7 calendar days</strong> of your purchase date.</li>
              <li>
                You have used <strong>fewer than 3 AI feedback sessions</strong> (Speaking or Writing
                combined) since your purchase.
              </li>
              <li>Your account is in good standing with no violations of our Terms and Conditions.</li>
            </ul>
            <p>
              We offer this 7-day window to give you sufficient time to evaluate the Platform without
              significant risk.
            </p>
          </Section>

          <Section title="2. Non-Refundable Circumstances">
            <p>Refunds will <strong>not</strong> be granted in the following situations:</p>
            <ul>
              <li>
                More than 7 calendar days have passed since the date of purchase.
              </li>
              <li>
                You have used 3 or more AI feedback sessions, indicating substantial use of the
                service.
              </li>
              <li>
                The refund request is made in connection with a dispute or chargeback filed directly
                with your bank or payment provider without first contacting us.
              </li>
              <li>
                Your account has been suspended or terminated for violating our Terms and Conditions.
              </li>
              <li>
                The purchase was made through a promotional offer or third-party partnership
                explicitly marked as non-refundable.
              </li>
            </ul>
          </Section>

          <Section title="3. How to Request a Refund">
            <p>To submit a refund request:</p>
            <ol>
              <li>
                Email us at{' '}
                <a href="mailto:support@easyidea.space" className="text-primary hover:underline">
                  support@easyidea.space
                </a>{' '}
                with the subject line <strong>&quot;Refund Request&quot;</strong>.
              </li>
              <li>
                Include the email address associated with your account and your payment reference
                or receipt number.
              </li>
              <li>
                Briefly describe the reason for your refund request (optional, but helps us improve).
              </li>
            </ol>
            <p>
              We will acknowledge your request within <strong>2 business days</strong> and process
              eligible refunds within <strong>5–10 business days</strong> of approval.
            </p>
          </Section>

          <Section title="4. Refund Method">
            <p>
              Approved refunds will be returned to the original payment method used at the time of
              purchase. We are unable to issue refunds to a different card or account.
            </p>
            <p>
              Processing times may vary depending on your bank or card issuer. IELTS PREP is not
              responsible for any delays imposed by third-party financial institutions.
            </p>
          </Section>

          <Section title="5. Partial Refunds">
            <p>
              We do not offer partial refunds for unused access days. Access is sold as a single
              block and refunds are only available for the full purchase amount under the conditions
              described in Section 1.
            </p>
          </Section>

          <Section title="6. Technical Issues">
            <p>
              If you experience a technical problem that prevents you from using the Platform and
              the issue cannot be resolved by our support team, we will consider a full or partial
              refund on a case-by-case basis, even outside the standard 7-day window.
            </p>
            <p>
              Please contact{' '}
              <a href="mailto:support@easyidea.space" className="text-primary hover:underline">
                support@easyidea.space
              </a>{' '}
              and include a description of the issue and any relevant screenshots or error messages.
            </p>
          </Section>

          <Section title="7. Changes to This Policy">
            <p>
              We may update this Refund Policy from time to time. Changes take effect immediately
              upon publication. The refund policy that applies to your purchase is the one in force
              at the date of your transaction.
            </p>
          </Section>

          <Section title="8. Contact Us">
            <p>
              For refund requests or questions about this policy, please reach out to us at:
            </p>
            <address className="not-italic bg-slate-50 rounded-xl p-5 border border-slate-200 mt-4">
              <strong className="block text-slate-900 mb-1">IELTS PREP Support</strong>
              <a href="mailto:support@ieltsprep.app" className="text-primary hover:underline">
                support@ieltsprep.app
              </a>
            </address>
          </Section>
        </div>

        {/* Navigation between legal pages */}
        <div className="mt-16 pt-8 border-t border-slate-100 flex flex-wrap gap-4 justify-between items-center">
          <p className="text-sm text-slate-500">Also read:</p>
          <div className="flex gap-4">
            <Link
              href="/terms-and-conditions"
              className="text-sm font-medium text-slate-700 hover:text-primary transition-colors border border-slate-200 rounded-lg px-4 py-2 hover:border-blue-300 hover:bg-blue-50"
            >
              Terms &amp; Conditions →
            </Link>
            <Link
              href="/privacy-policy"
              className="text-sm font-medium text-slate-700 hover:text-primary transition-colors border border-slate-200 rounded-lg px-4 py-2 hover:border-blue-300 hover:bg-blue-50"
            >
              Privacy Policy →
            </Link>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="py-8 px-6 bg-white border-t border-slate-100">
        <div className="container mx-auto max-w-3xl flex flex-col md:flex-row justify-between items-center gap-4 text-sm text-slate-500">
          <span>© {new Date().getFullYear()} IELTS PREP. All rights reserved.</span>
          <div className="flex gap-5">
            <Link href="/terms-and-conditions" className="hover:text-primary">
              Terms
            </Link>
            <Link href="/privacy-policy" className="hover:text-primary">
              Privacy
            </Link>
            <Link href="/refund-policy" className="hover:text-primary font-medium text-primary">
              Refunds
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold text-slate-900 mb-3">{title}</h2>
      <div className="space-y-3 text-slate-600 leading-relaxed">{children}</div>
    </section>
  )
}
