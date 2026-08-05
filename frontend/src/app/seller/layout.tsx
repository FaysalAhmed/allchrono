import type { Metadata } from 'next';
import Link from 'next/link';
import { RequireAuth } from '@/components/RequireAuth';

export const metadata: Metadata = {
  title: 'Seller Console',
  description: 'Manage your watch listings and trades on AllChrono.',
};

const CONSOLE_LINKS = [
  { href: '/seller', label: 'Dashboard' },
  { href: '/seller/list/new', label: 'Create listing' },
];

export default function SellerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <RequireAuth>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold text-slate-900">
            Seller Console
          </h1>
          <nav className="flex gap-3 text-sm">
            {CONSOLE_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-slate-700 hover:border-brand-500"
              >
                {link.label}
              </Link>
            ))}
          </nav>
        </div>
        {children}
      </div>
    </RequireAuth>
  );
}
