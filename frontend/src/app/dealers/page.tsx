import type { Metadata } from 'next';
import Link from 'next/link';
import DealerCard from '@/components/DealerCard';
import { api } from '@/lib/api';

const PAGE_SIZE = 12;

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

function dealerDirectoryUrl(page: number, location?: string): string {
  const params = new URLSearchParams();
  if (page > 1) params.set('page', String(page));
  if (location) params.set('location', location);
  const qs = params.toString();
  return qs ? `${SITE_URL}/dealers?${qs}` : `${SITE_URL}/dealers`;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: { page?: string; location?: string };
}): Promise<Metadata> {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const location = searchParams.location?.trim() || undefined;
  const canonical = dealerDirectoryUrl(page, location);

  return {
    title: location ? `Dealers in ${location}` : 'Dealer Directory',
    description:
      'Browse verified luxury watch dealers on AllChrono. Every dealer is KYC-verified and backed by our escrow and service passport infrastructure.',
    alternates: { canonical },
    openGraph: {
      title: 'AllChrono Dealer Directory',
      description:
        'Browse verified luxury watch dealers on AllChrono.',
      url: canonical,
      type: 'website',
    },
  };
}

export default async function DealerDirectoryPage({
  searchParams,
}: {
  searchParams: { page?: string; location?: string };
}) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const location = searchParams.location?.trim() || undefined;

  const { data, meta } = await api.listDealers({
    page,
    limit: PAGE_SIZE,
    location,
  });

  const paginationHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (targetPage > 1) params.set('page', String(targetPage));
    if (location) params.set('location', location);
    const qs = params.toString();
    return qs ? `/dealers?${qs}` : '/dealers';
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'AllChrono Dealer Directory',
    description:
      'Verified luxury watch dealers backed by the AllChrono escrow and passport infrastructure.',
    numberOfItems: meta.total,
    itemListElement: data.map((dealer, index) => ({
      '@type': 'ListItem',
      position: (page - 1) * PAGE_SIZE + index + 1,
      item: {
        '@type': 'Person',
        name: `${dealer.firstName} ${dealer.lastName}`,
        url: `${SITE_URL}/dealers/${dealer.id}`,
        jobTitle: 'Watch Dealer',
      },
    })),
  };

  return (
    <div className="pb-16 bg-brand-canvas">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Hero Header */}
      <section className="relative overflow-hidden bg-brand-emerald-deep text-white py-16 px-4 sm:px-6 lg:px-8 mb-10 border-b border-emerald-900/40">
        <div className="relative mx-auto max-w-5xl text-center">
          <span className="font-body text-[11px] font-semibold tracking-[0.32em] uppercase text-brand-gold border border-brand-gold-muted/40 rounded-full px-4 py-1.5 bg-brand-emerald-mid/50 mb-4 inline-block">
            VERIFIED DEALER NETWORK
          </span>
          <h1 className="font-display text-brand-ivory text-4xl sm:text-5xl font-normal leading-tight tracking-tight max-w-3xl mx-auto mt-2">
            Dealer Directory
          </h1>
          <p className="font-body text-brand-ivory/80 mt-4 text-base max-w-xl mx-auto">
            Every dealer on AllChrono is KYC-verified and operates within our
            escrow-backed execution layer with cryptographic service passports.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Directory Header */}
        <div className="mb-8 flex items-center justify-between border-b border-[#EAEAEA] pb-5">
          <div>
            <span className="font-body text-[11px] font-semibold tracking-[0.32em] uppercase text-brand-gold-muted block mb-1">
              NETWORK DIRECTORY
            </span>
            <h2 className="text-3xl font-normal font-display text-brand-emerald-deep">
              {location ? `Dealers in ${location}` : 'All Verified Dealers'}
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-sans">
              Showing {data.length} of {meta.total} verified dealers
            </p>
          </div>
        </div>

        {/* Dealer Grid */}
        {data.length === 0 ? (
          <div className="rounded border border-dashed border-[#EAEAEA] bg-white py-16 text-center shadow-sm">
            <svg
              className="mx-auto h-12 w-12 text-slate-400"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1}
                d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"
              />
            </svg>
            <h3 className="mt-4 text-base font-normal font-display text-brand-emerald-deep">
              No dealers found
            </h3>
            <p className="mt-1 text-sm text-slate-500 font-sans">
              {location
                ? 'Try a different location filter.'
                : 'No verified dealers yet.'}
            </p>
            <Link
              href="/dealers"
              className="mt-4 inline-flex items-center rounded bg-brand-emerald-deep px-5 py-2 text-xs font-medium text-brand-ivory hover:bg-brand-emerald-mid"
            >
              View All Dealers
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {data.map((dealer) => (
              <DealerCard key={dealer.id} dealer={dealer} />
            ))}
          </div>
        )}

        {/* Pagination */}
        <nav className="mt-12 flex items-center justify-between border-t border-[#EAEAEA] pt-6 text-sm font-medium">
          <Link
            href={paginationHref(meta.page - 1)}
            aria-disabled={!meta.hasPrev}
            className={`flex items-center gap-1.5 rounded border border-[#EAEAEA] bg-white px-4 py-2 transition-all ${
              meta.hasPrev
                ? 'text-brand-ink shadow-sm hover:border-brand-emerald-deep hover:text-brand-emerald-deep'
                : 'cursor-not-allowed opacity-40 text-slate-300'
            }`}
          >
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 19l-7-7 7-7"
              />
            </svg>
            Previous
          </Link>

          <span className="text-slate-600 font-medium text-xs sm:text-sm font-mono">
            Page{' '}
            <strong className="text-brand-emerald-deep font-bold">
              {meta.page}
            </strong>{' '}
            of{' '}
            <strong className="text-brand-emerald-deep font-bold">
              {meta.totalPages}
            </strong>{' '}
            · <span className="text-slate-500">{meta.total} dealers</span>
          </span>

          <Link
            href={paginationHref(meta.page + 1)}
            aria-disabled={!meta.hasNext}
            className={`flex items-center gap-1.5 rounded border border-[#EAEAEA] bg-white px-4 py-2 transition-all ${
              meta.hasNext
                ? 'text-brand-ink shadow-sm hover:border-brand-emerald-deep hover:text-brand-emerald-deep'
                : 'cursor-not-allowed opacity-40 text-slate-300'
            }`}
          >
            Next
            <svg
              className="h-4 w-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M9 5l7 7-7 7"
              />
            </svg>
          </Link>
        </nav>
      </div>
    </div>
  );
}
