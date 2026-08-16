import Link from 'next/link';
import Image from 'next/image';

export default function Footer() {
  return (
    <footer className="border-t border-emerald-900/60 bg-brand-emerald-deep text-slate-300 text-sm">
      {/* Upper Trust Strip */}
      <div className="border-b border-emerald-900/50 bg-emerald-950/60 py-6">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-brand-emerald-mid text-brand-gold ring-1 ring-brand-gold-muted/30">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <div>
                <h4 className="font-semibold text-brand-ivory font-sans">
                  100% Cryptographic Passport
                </h4>
                <p className="text-xs text-brand-gold-muted font-mono">
                  SHA-256 ledger chain verified
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-brand-emerald-mid text-brand-gold ring-1 ring-brand-gold-muted/30">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
              </div>
              <div>
                <h4 className="font-semibold text-brand-ivory font-sans">
                  Escrow Secured Payouts
                </h4>
                <p className="text-xs text-brand-gold-muted font-mono">
                  7% platform fee • Idempotent
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-brand-emerald-mid text-brand-gold ring-1 ring-brand-gold-muted/30">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4"
                  />
                </svg>
              </div>
              <div>
                <h4 className="font-semibold text-brand-ivory font-sans">
                  Insured Cross-Border Logistics
                </h4>
                <p className="text-xs text-brand-gold-muted font-mono">
                  SLA monitoring & carrier tracking
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-brand-emerald-mid text-brand-gold ring-1 ring-brand-gold-muted/30">
                <svg
                  className="h-5 w-5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                  />
                </svg>
              </div>
              <div>
                <h4 className="font-semibold text-brand-ivory font-sans">
                  Official Horological Authenticators
                </h4>
                <p className="text-xs text-brand-gold-muted font-mono">
                  Watchmaker verdict guaranteed
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Footer Links */}
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-5">
          {/* Brand Col */}
          <div className="lg:col-span-2 space-y-4">
            <Link href="/" className="inline-flex items-center gap-3">
              <Image
                src="/logo/logo-only-ivory.svg"
                alt="AllChrono mark"
                width={32}
                height={32}
                className="h-8 w-auto"
              />
              <Image
                src="/logo/name-only-ivory.svg"
                alt="AllChrono"
                width={140}
                height={22}
                className="h-5 w-auto"
              />
            </Link>
            <p className="max-w-sm text-xs leading-relaxed text-slate-300 font-sans">
              Watchmaker-led authentication, escrow-secured settlement, and
              insurance-backed certificates — engineered into a single execution
              layer for global luxury watch trading.
            </p>
            <div className="flex items-center gap-3 pt-2 text-xs font-mono text-slate-300">
              <span className="inline-flex items-center gap-1.5 rounded bg-emerald-950 px-2.5 py-1 ring-1 ring-emerald-800">
                <span className="h-2 w-2 rounded-full bg-brand-gold animate-pulse"></span>
                SHA-256 Chain Active
              </span>
              <span className="inline-flex items-center gap-1 rounded bg-emerald-950 px-2.5 py-1 ring-1 ring-emerald-800">
                Escrow v1.1
              </span>
            </div>
          </div>

          {/* Luxury Brands Column */}
          <div>
            <h3 className="font-semibold text-brand-gold text-[11px] uppercase tracking-[0.25em] mb-4 font-mono">
              Popular Brands
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link
                  href="/?q=Rolex"
                  className="hover:text-brand-gold transition-colors"
                >
                  Rolex
                </Link>
              </li>
              <li>
                <Link
                  href="/?q=Patek%20Philippe"
                  className="hover:text-brand-gold transition-colors"
                >
                  Patek Philippe
                </Link>
              </li>
              <li>
                <Link
                  href="/?q=Audemars%20Piguet"
                  className="hover:text-brand-gold transition-colors"
                >
                  Audemars Piguet
                </Link>
              </li>
              <li>
                <Link
                  href="/?q=Omega"
                  className="hover:text-brand-gold transition-colors"
                >
                  Omega
                </Link>
              </li>
              <li>
                <Link
                  href="/?q=Tudor"
                  className="hover:text-brand-gold transition-colors"
                >
                  Tudor
                </Link>
              </li>
              <li>
                <Link
                  href="/?q=Cartier"
                  className="hover:text-brand-gold transition-colors"
                >
                  Cartier
                </Link>
              </li>
            </ul>
          </div>

          {/* Marketplace Navigation */}
          <div>
            <h3 className="font-semibold text-brand-gold text-[11px] uppercase tracking-[0.25em] mb-4 font-mono">
              Execution Layer
            </h3>
            <ul className="space-y-2 text-xs">
              <li>
                <Link
                  href="/"
                  className="hover:text-brand-gold transition-colors"
                >
                  Watch Catalogue
                </Link>
              </li>
              <li>
                <Link
                  href="/purchases"
                  className="hover:text-brand-gold transition-colors"
                >
                  My Purchases & Trades
                </Link>
              </li>
              <li>
                <Link
                  href="/seller"
                  className="hover:text-brand-gold transition-colors"
                >
                  Seller & Dealer Console
                </Link>
              </li>
              <li>
                <Link
                  href="/authenticator"
                  className="hover:text-brand-gold transition-colors"
                >
                  Authenticator Portal
                </Link>
              </li>
              <li>
                <Link
                  href="/admin"
                  className="hover:text-brand-gold transition-colors"
                >
                  Admin Console
                </Link>
              </li>
            </ul>
          </div>

          {/* Security & Ledger */}
          <div>
            <h3 className="font-semibold text-brand-gold text-[11px] uppercase tracking-[0.25em] mb-4 font-mono">
              Guarantees
            </h3>
            <ul className="space-y-2 text-xs font-mono">
              <li>
                <span className="text-slate-300">Append-Only SHA-256</span>
              </li>
              <li>
                <span className="text-slate-300">7% Platform Commission</span>
              </li>
              <li>
                <span className="text-slate-300">Idempotency-Key Escrow</span>
              </li>
              <li>
                <span className="text-slate-300">SLA Dispute Monitoring</span>
              </li>
              <li>
                <span className="text-slate-300">Role-Guarded Security</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="mt-12 border-t border-emerald-900/60 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-4">
          <p>
            © {new Date().getFullYear()} AllChrono Inc. Global Watch
            Infrastructure.
          </p>
          <div className="flex items-center gap-6 font-mono text-[11px]">
            <span className="hover:text-brand-gold cursor-pointer">
              Escrow Terms
            </span>
            <span className="hover:text-brand-gold cursor-pointer">
              Privacy Policy
            </span>
            <span className="hover:text-brand-gold cursor-pointer">
              Passport Ledger Spec
            </span>
          </div>
        </div>
      </div>
    </footer>
  );
}
