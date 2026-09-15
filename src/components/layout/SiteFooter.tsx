import Link from 'next/link'
import { BrandMark } from '@/components/brand/BrandMark'

const footerLinks = [
  { href: '/privacy-policy', label: 'Privacy' },
  { href: '/terms-and-conditions', label: 'Terms' },
  { href: '/refund-policy', label: 'Refunds' },
]

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-6 px-6 py-10 md:flex-row">
        <div className="flex flex-col items-center gap-2 md:items-start">
          <BrandMark size="sm" />
          <p className="text-sm text-slate-500">AI speaking and writing practice for the IELTS exam.</p>
        </div>
        <p className="text-sm text-slate-500">© {new Date().getFullYear()} IELTS PREP. All rights reserved.</p>
        <nav className="flex gap-6 text-sm text-slate-500" aria-label="Legal">
          {footerLinks.map((link) => (
            <Link key={link.href} href={link.href} className="hover:text-slate-900">
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  )
}
