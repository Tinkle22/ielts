import type { Metadata } from 'next'
import Link from 'next/link'

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Learn how IELTS PREP collects, uses, and protects your personal data in accordance with applicable privacy laws.',
  alternates: {
    canonical: '/privacy-policy',
  },
}

const lastUpdated = 'May 13, 2025'

export default function PrivacyPolicyPage() {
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
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-violet-900 py-16 px-6">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(139,92,246,0.25),transparent_60%)]" />
        <div className="container mx-auto max-w-3xl relative z-10 text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-violet-500/20 border border-violet-400/30 text-violet-300 text-xs font-semibold mb-5 uppercase tracking-wide">
            Legal
          </div>
          <h1 className="text-4xl md:text-5xl font-bold text-white mb-4">Privacy Policy</h1>
          <p className="text-indigo-200 text-base">
            Last updated: <time dateTime="2025-05-13">{lastUpdated}</time>
          </p>
        </div>
      </div>

      {/* Content */}
      <main className="container mx-auto max-w-3xl px-6 py-14">
        <div className="prose prose-slate prose-lg max-w-none">
          <p className="lead text-slate-600 text-lg leading-relaxed">
            Your privacy matters to us. This Privacy Policy explains how IELTS PREP (&quot;we&quot;, &quot;us&quot;, or
            &quot;our&quot;) collects, uses, stores, and protects your personal data when you use our platform.
          </p>

          <Section title="1. Who We Are">
            <p>
              IELTS PREP is an AI-powered IELTS preparation platform. For any privacy-related
              enquiries, please contact us at{' '}
              <a href="mailto:support@easyidea.space" className="text-primary hover:underline">
                support@easyidea.space
              </a>
              .
            </p>
          </Section>

          <Section title="2. Information We Collect">
            <p>We collect the following categories of information:</p>
            <ul>
              <li>
                <strong>Account Data:</strong> Name, email address, and password (hashed) when you
                register.
              </li>
              <li>
                <strong>Usage Data:</strong> Practice session history, AI feedback received, band
                score estimates, and feature interactions.
              </li>
              <li>
                <strong>Submitted Content:</strong> Speaking recordings and written essay text that
                you submit for AI analysis.
              </li>
              <li>
                <strong>Payment Data:</strong> Transaction references and subscription status. We do
                not store full card numbers — these are handled by our payment processor.
              </li>
              <li>
                <strong>Technical Data:</strong> IP address, browser type, device information, and
                cookies / session identifiers.
              </li>
            </ul>
          </Section>

          <Section title="3. How We Use Your Information">
            <p>We use your data to:</p>
            <ul>
              <li>Provide, operate, and improve the Platform.</li>
              <li>Generate AI feedback on your speaking and writing submissions.</li>
              <li>Manage your account, subscriptions, and access.</li>
              <li>Send transactional emails (account confirmation, payment receipts).</li>
              <li>
                Detect, prevent, and address fraudulent or abusive activity.
              </li>
              <li>
                Comply with legal obligations.
              </li>
            </ul>
            <p>
              We do not sell your personal data to third parties.
            </p>
          </Section>

          <Section title="4. Legal Basis for Processing">
            <p>We process your personal data on the following legal grounds:</p>
            <ul>
              <li>
                <strong>Contract:</strong> Processing necessary to deliver the service you signed up
                for.
              </li>
              <li>
                <strong>Legitimate Interests:</strong> Improving our Platform, maintaining security,
                and preventing abuse.
              </li>
              <li>
                <strong>Legal Obligation:</strong> Where required by applicable law.
              </li>
              <li>
                <strong>Consent:</strong> For optional communications such as newsletters, where
                you opt in.
              </li>
            </ul>
          </Section>

          <Section title="5. Data Sharing and Third Parties">
            <p>
              We share data only with trusted service providers strictly necessary to operate the
              Platform, including:
            </p>
            <ul>
              <li>
                <strong>Supabase</strong> — database, authentication, and storage.
              </li>
              <li>
                <strong>AI Model Providers</strong> — processing your submissions to generate
                feedback (data is not used to train public models without your consent).
              </li>
              <li>
                <strong>Payment Processors</strong> — securely handling transactions.
              </li>
              <li>
                <strong>Analytics &amp; Error Tracking</strong> — aggregated, anonymised performance
                data only.
              </li>
            </ul>
            <p>All third parties are contractually required to protect your data.</p>
          </Section>

          <Section title="6. Data Retention">
            <p>
              We retain your personal data for as long as your account is active or as needed to
              provide services. Submitted content (recordings, essays) may be retained for up to
              90 days after submission to facilitate re-review, then deleted automatically.
            </p>
            <p>
              You may request deletion of your data at any time — see Section 8.
            </p>
          </Section>

          <Section title="7. Cookies">
            <p>
              We use essential cookies and session tokens to operate the Platform. These are strictly
              necessary and cannot be disabled without affecting functionality. We do not use
              third-party advertising cookies.
            </p>
          </Section>

          <Section title="8. Your Rights">
            <p>Depending on your jurisdiction, you may have the right to:</p>
            <ul>
              <li>Access the personal data we hold about you.</li>
              <li>Request correction of inaccurate data.</li>
              <li>Request erasure (&quot;right to be forgotten&quot;).</li>
              <li>Object to or restrict certain processing.</li>
              <li>Data portability.</li>
              <li>Withdraw consent where processing is consent-based.</li>
            </ul>
            <p>
              To exercise any of these rights, contact us at{' '}
              <a href="mailto:support@easyidea.space" className="text-primary hover:underline">
                support@easyidea.space
              </a>
              . We will respond within 30 days.
            </p>
          </Section>

          <Section title="9. Children's Privacy">
            <p>
              The Platform is not intended for users under the age of 16. We do not knowingly
              collect personal data from children. If you believe we have collected data from a
              child, please contact us immediately.
            </p>
          </Section>

          <Section title="10. Security">
            <p>
              We implement industry-standard security measures, including encrypted data storage,
              HTTPS-only transmission, and strict access controls. However, no method of electronic
              transmission or storage is 100% secure, and we cannot guarantee absolute security.
            </p>
          </Section>

          <Section title="11. Changes to This Policy">
            <p>
              We may update this Privacy Policy periodically. We will notify you of material changes
              by updating the &quot;Last updated&quot; date and, where appropriate, via email. Continued use of
              the Platform after changes constitutes acceptance of the revised Policy.
            </p>
          </Section>

          <Section title="12. Contact Us">
            <p>For any privacy-related questions or requests:</p>
            <address className="not-italic bg-slate-50 rounded-xl p-5 border border-slate-200 mt-4">
              <strong className="block text-slate-900 mb-1">IELTS PREP — Privacy Team</strong>
              <a href="mailto:support@easyidea.space" className="text-primary hover:underline">
                support@easyidea.space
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
              href="/refund-policy"
              className="text-sm font-medium text-slate-700 hover:text-primary transition-colors border border-slate-200 rounded-lg px-4 py-2 hover:border-blue-300 hover:bg-blue-50"
            >
              Refund Policy →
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
            <Link href="/privacy-policy" className="hover:text-primary font-medium text-primary">
              Privacy
            </Link>
            <Link href="/refund-policy" className="hover:text-primary">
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
