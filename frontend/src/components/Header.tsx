import Link from 'next/link';
import { AuthStatus } from './AuthStatus';
import AdminNavLink from './AdminNavLink';

const NAV_LINKS = [
  { href: '/', label: 'Catalogue' },
  { href: '/purchases', label: 'My Purchases' },
  { href: '/seller', label: 'Seller Console' },
  { href: '/authenticator', label: 'Authenticator Console' },
];

export default function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Link href="/" className="text-lg font-semibold text-brand-600">
          AllChrono
        </Link>
        <nav className="flex items-center gap-6 text-sm">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-slate-600 transition-colors hover:text-brand-600"
            >
              {link.label}
            </Link>
          ))}
          <AdminNavLink />
          <AuthStatus />
        </nav>
      </div>
    </header>
  );
}
