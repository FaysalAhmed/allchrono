import type { Metadata } from 'next';
import Link from 'next/link';
import { RequireRole } from '@/components/RequireRole';

export const metadata: Metadata = {
  title: 'Admin Console',
  description: 'Operational controls for every AllChrono trade.',
};

const ADMIN_ROLES = ['ADMIN'];

const CONSOLE_LINKS = [
  { href: '/admin', label: 'Dashboard' },
];

export default function AdminLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <RequireRole roles={ADMIN_ROLES}>
      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-2xl font-semibold text-slate-900">
            Admin Console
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
    </RequireRole>
  );
}
