import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import WatchCard from '@/components/WatchCard';
import { api } from '@/lib/api';
import type { DealerDetailWatch } from '@/lib/api';

export const dynamic = 'force-dynamic';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  try {
    const dealer = await api.getDealer(params.id);
    const canonical = `${SITE_URL}/dealers/${dealer.id}`;
    const description = `${dealer.firstName} ${dealer.lastName} — verified luxury watch dealer on AllChrono.${dealer.location ? ` Based in ${dealer.location}.` : ''} ${dealer.watchCount} active listing${dealer.watchCount === 1 ? '' : 's'}.`;
    return {
      title: `${dealer.firstName} ${dealer.lastName} | Dealer Profile`,
      description,
      alternates: { canonical },
      openGraph: {
        title: `${dealer.firstName} ${dealer.lastName} | AllChrono Dealer`,
        description,
        url: canonical,
        type: 'profile',
      },
    };
  } catch {
    return { title: 'Dealer not found' };
  }
}

export default async function DealerDetailPage({
  params,
}: {
  params: { id: string };
}) {
  let dealer;
  try {
    dealer = await api.getDealer(params.id);
  } catch {
    notFound();
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: `${dealer.firstName} ${dealer.lastName}`,
    url: `${SITE_URL}/dealers/${dealer.id}`,
    jobTitle: 'Verified Watch Dealer',
    address: dealer.location
      ? { '@type': 'PostalAddress', addressLocality: dealer.location }
      : undefined,
    description: dealer.bio ?? undefined,
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Breadcrumb */}
      <nav className="mb-6 flex items-center gap-2 text-xs text-brand-stone font-body">
        <Link href="/" className="hover:text-brand-emerald-deep transition-colors">
          Home
        </Link>
        <span>/</span>
        <Link
          href="/dealers"
          className="hover:text-brand-emerald-deep transition-colors"
        >
          Dealers
        </Link>
        <span>/</span>
        <span className="text-brand-emerald-deep font-medium">
          {dealer.firstName} {dealer.lastName}
        </span>
      </nav>

      {/* Dealer Profile Header */}
      <div className="mb-10 grid gap-8 lg:grid-cols-[1fr_300px]">
        <section>
          <div className="flex items-start gap-5">
            <div className="h-16 w-16 rounded-full bg-brand-emerald-deep text-brand-gold flex items-center justify-center font-bold font-serif text-2xl shrink-0">
              {dealer.firstName?.[0] ?? 'D'}
              {dealer.lastName?.[0] ?? ''}
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="font-display text-3xl sm:text-4xl font-normal text-brand-emerald-deep">
                  {dealer.firstName} {dealer.lastName}
                </h1>
                <span
                  className={`rounded border px-2.5 py-0.5 text-[10px] font-semibold font-mono ${
                    dealer.kycStatus === 'VERIFIED'
                      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
                      : dealer.kycStatus === 'REJECTED'
                        ? 'bg-red-100 text-red-700 border-red-200'
                        : 'bg-amber-100 text-amber-700 border-amber-200'
                  }`}
                >
                  {dealer.kycStatus}
                </span>
              </div>
              {dealer.location && (
                <p className="mt-1 flex items-center gap-1.5 text-sm text-brand-stone font-sans">
                  <svg
                    className="h-4 w-4 shrink-0"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  {dealer.location}
                </p>
              )}
              {dealer.bio && (
                <p className="mt-3 text-sm text-slate-600 font-sans leading-relaxed max-w-2xl">
                  {dealer.bio}
                </p>
              )}
            </div>
          </div>
        </section>

        {/* Stats Card */}
        <section className="rounded border border-[#EAEAEA] bg-white p-5 shadow-sm space-y-3">
          <h2 className="font-body text-[10px] font-semibold tracking-wider uppercase text-brand-gold-muted mb-2">
            Dealer Stats
          </h2>
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <div className="font-display text-2xl font-normal text-brand-emerald-deep">
                {dealer.watchCount}
              </div>
              <div className="text-[10px] text-brand-stone font-sans mt-0.5">
                Active Listings
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-normal text-brand-emerald-deep">
                {dealer.stats.totalTrades}
              </div>
              <div className="text-[10px] text-brand-stone font-sans mt-0.5">
                Total Trades
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-normal text-brand-emerald-deep">
                {dealer.stats.shippedTrades}
              </div>
              <div className="text-[10px] text-brand-stone font-sans mt-0.5">
                Shipped
              </div>
            </div>
            <div>
              <div className="font-display text-2xl font-normal text-brand-emerald-deep">
                {dealer.stats.slaComplianceRate !== null
                  ? `${dealer.stats.slaComplianceRate}%`
                  : '—'}
              </div>
              <div className="text-[10px] text-brand-stone font-sans mt-0.5">
                SLA Compliance
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Watch Listings Grid */}
      <section>
        <div className="flex items-center justify-between mb-6 border-b border-[#EAEAEA] pb-3">
          <h2 className="font-display text-2xl font-normal text-brand-emerald-deep">
            Active Listings
          </h2>
          <span className="text-xs font-mono text-brand-gold-muted bg-brand-paper px-3 py-1 rounded border border-[#EAEAEA]">
            {dealer.watchCount} {dealer.watchCount === 1 ? 'watch' : 'watches'}
          </span>
        </div>

        {dealer.watches.length === 0 ? (
          <div className="rounded border border-dashed border-[#EAEAEA] bg-white py-12 text-center shadow-sm">
            <p className="text-sm text-slate-500 font-sans">
              This dealer has no active listings yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {dealer.watches.map((watch: DealerDetailWatch) => (
              <WatchCard key={watch.id} watch={watch} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
