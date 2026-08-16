import type { Metadata } from 'next';
import Link from 'next/link';
import WatchCard from '@/components/WatchCard';
import { api } from '@/lib/api';
import type { WatchStatus } from '@/lib/api';

export const metadata: Metadata = {
  title: 'AllChrono Catalogue | Verified Luxury Watch Infrastructure',
  description:
    'Watchmaker-led authentication, escrow-secured settlement, and insurance-backed certificates — engineered into a single execution layer for global luxury watch trading.',
};

const PAGE_SIZE = 12;

const VALID_STATUSES: WatchStatus[] = ['AVAILABLE', 'IN_TRADE', 'SOLD'];

export default async function CataloguePage({
  searchParams,
}: {
  searchParams: { page?: string; status?: string; q?: string };
}) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const status = VALID_STATUSES.includes(searchParams.status as WatchStatus)
    ? (searchParams.status as WatchStatus)
    : undefined;
  const searchQuery = searchParams.q?.trim() || '';

  // Fetch page data and lightweight distinct brands list from backend endpoint
  const [{ data: rawData, meta }, availableBrands] = await Promise.all([
    api.listWatches({
      page,
      limit: PAGE_SIZE,
      status,
    }),
    api.getWatchBrands().catch(() => []),
  ]);

  const popularBrands =
    availableBrands.length > 0
      ? availableBrands
      : ['Rolex', 'Patek Philippe', 'Audemars Piguet', 'Omega', 'Tudor'];

  // Client-side search filtering fallback if q is specified
  const data = searchQuery
    ? rawData.filter(
        (w) =>
          w.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
          w.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
          w.referenceNumber.toLowerCase().includes(searchQuery.toLowerCase()),
      )
    : rawData;

  const paginationHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (targetPage > 1) params.set('page', String(targetPage));
    if (status) params.set('status', status);
    if (searchQuery) params.set('q', searchQuery);
    const qs = params.toString();
    return qs ? `/?${qs}#catalogue` : '/#catalogue';
  };

  const statusHref = (newStatus?: string) => {
    const params = new URLSearchParams();
    if (newStatus) params.set('status', newStatus);
    if (searchQuery) params.set('q', searchQuery);
    const qs = params.toString();
    return qs ? `/?${qs}#catalogue` : '/#catalogue';
  };

  return (
    <div className="pb-16 bg-brand-canvas scroll-smooth">
      {/* AllChrono Official Hero Header Section */}
      <section className="relative overflow-hidden bg-brand-emerald-deep text-white py-20 px-4 sm:px-6 lg:px-8 mb-12 shadow-xl border-b border-emerald-900/40">
        <div className="relative mx-auto max-w-5xl text-center">
          <div className="inline-block mb-4">
            <span className="font-body text-[11px] font-semibold tracking-[0.32em] uppercase text-brand-gold border border-brand-gold-muted/40 rounded-full px-4 py-1.5 bg-brand-emerald-mid/50">
              BUILT FOR THE GLOBAL MARKET
            </span>
          </div>

          <h1 className="font-display text-brand-ivory text-4xl sm:text-5xl lg:text-6xl font-normal leading-[1.05] tracking-tight max-w-4xl mx-auto">
            The trusted infrastructure for global watch trading.
          </h1>

          <div className="font-body text-brand-ivory/85 max-w-[620px] mx-auto mt-6 text-base leading-[1.6] sm:text-lg">
            <p>
              Every transaction is built on a single execution layer that
              includes international escrow, watchmaker-led authentication, and
              insured cross-border logistics.
            </p>
          </div>

          {/* Popular Luxury Brand Filter Pills */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-2 max-w-4xl mx-auto">
            <span className="font-body text-[10px] font-semibold uppercase tracking-[0.25em] text-brand-gold-muted mr-2">
              PRESTIGE MARQUES:
            </span>
            {popularBrands.map((brand) => (
              <Link
                key={brand}
                href={`/?q=${encodeURIComponent(brand)}#catalogue`}
                className={`rounded px-3.5 py-1.5 text-xs font-medium transition-all ${
                  searchQuery.toLowerCase() === brand.toLowerCase()
                    ? 'bg-brand-gold text-brand-emerald-deep font-semibold shadow-sm'
                    : 'bg-brand-emerald-mid/70 text-brand-ivory border border-brand-gold-muted/30 hover:bg-brand-gold hover:text-brand-emerald-deep'
                }`}
              >
                {brand}
              </Link>
            ))}
          </div>

          {/* Execution Layer Key Metrics Bar */}
          <div className="mt-12 grid grid-cols-2 sm:grid-cols-3 gap-6 border-t border-emerald-900/60 pt-8 max-w-3xl mx-auto text-left">
            <div className="flex items-center gap-3">
              <div className="text-brand-gold text-3xl font-normal font-display">
                100%
              </div>
              <div className="text-xs text-brand-ivory/80 leading-tight font-sans">
                Watchmaker Authenticated Passports
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-brand-gold text-3xl font-normal font-display">
                7%
              </div>
              <div className="text-xs text-brand-ivory/80 leading-tight font-sans font-mono">
                Fixed Platform Commission
              </div>
            </div>
            <div className="col-span-2 sm:col-span-1 flex items-center gap-3">
              <div className="text-brand-gold text-3xl font-normal font-display">
                Escrow
              </div>
              <div className="text-xs text-brand-ivory/80 leading-tight font-sans">
                Automated Carrier SLA Protection
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Catalogue Container with id="catalogue" */}
      <div
        id="catalogue"
        className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 scroll-mt-24"
      >
        {/* Filter Controls Bar */}
        <div className="mb-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-[#EAEAEA] pb-5">
          <div>
            <span className="font-body text-[11px] font-semibold tracking-[0.32em] uppercase text-brand-gold-muted block mb-1">
              EXECUTION LAYER CATALOGUE
            </span>
            <h2 className="text-3xl font-normal font-display text-brand-emerald-deep">
              {searchQuery
                ? `Search results for "${searchQuery}"`
                : 'Available Timepieces'}
            </h2>
            <p className="text-xs text-slate-500 mt-1 font-sans">
              Showing {data.length} of {meta.total} verified luxury watch
              listings
            </p>
          </div>

          {/* Status Filter Tabs */}
          <div className="flex items-center gap-1 rounded bg-brand-paper p-1 text-xs font-medium border border-[#EAEAEA]">
            <Link
              href={statusHref(undefined)}
              className={`rounded px-3 py-1.5 transition-all ${
                !status
                  ? 'bg-brand-emerald-deep text-brand-ivory shadow-sm font-semibold'
                  : 'text-brand-ink hover:text-brand-emerald-deep'
              }`}
            >
              All Listings
            </Link>
            <Link
              href={statusHref('AVAILABLE')}
              className={`rounded px-3 py-1.5 transition-all ${
                status === 'AVAILABLE'
                  ? 'bg-brand-emerald-deep text-brand-gold shadow-sm font-semibold'
                  : 'text-brand-ink hover:text-brand-emerald-deep'
              }`}
            >
              Available
            </Link>
            <Link
              href={statusHref('IN_TRADE')}
              className={`rounded px-3 py-1.5 transition-all ${
                status === 'IN_TRADE'
                  ? 'bg-amber-700 text-white shadow-sm font-semibold'
                  : 'text-brand-ink hover:text-brand-emerald-deep'
              }`}
            >
              In Trade
            </Link>
            <Link
              href={statusHref('SOLD')}
              className={`rounded px-3 py-1.5 transition-all ${
                status === 'SOLD'
                  ? 'bg-slate-800 text-white shadow-sm font-semibold'
                  : 'text-brand-ink hover:text-brand-emerald-deep'
              }`}
            >
              Sold
            </Link>
          </div>
        </div>

        {/* Watch Grid */}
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
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <h3 className="mt-4 text-base font-normal font-display text-brand-emerald-deep">
              No timepieces found
            </h3>
            <p className="mt-1 text-sm text-slate-500 font-sans">
              Try adjusting your search query or status filters.
            </p>
            <Link
              href="/"
              className="mt-4 inline-flex items-center rounded bg-brand-emerald-deep px-5 py-2 text-xs font-medium text-brand-ivory hover:bg-brand-emerald-mid"
            >
              Reset Filters
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {data.map((watch) => (
              <WatchCard key={watch.id} watch={watch} />
            ))}
          </div>
        )}

        {/* Pagination Navigation */}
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
            · <span className="text-slate-500">{meta.total} watches</span>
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
