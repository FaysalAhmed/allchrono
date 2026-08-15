import type { Metadata } from 'next';
import Link from 'next/link';
import WatchCard from '@/components/WatchCard';
import { api } from '@/lib/api';
import type { Watch, WatchStatus } from '@/lib/api';

const PAGE_SIZE = 12;

const VALID_STATUSES: WatchStatus[] = ['AVAILABLE', 'IN_TRADE', 'SOLD'];

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

function catalogueUrl(page: number, status?: WatchStatus): string {
  const params = new URLSearchParams();
  if (page > 1) params.set('page', String(page));
  if (status) params.set('status', status);
  const qs = params.toString();
  return qs ? `${SITE_URL}/?${qs}` : `${SITE_URL}/`;
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: { page?: string; status?: string };
}): Promise<Metadata> {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const status = VALID_STATUSES.includes(searchParams.status as WatchStatus)
    ? (searchParams.status as WatchStatus)
    : undefined;

  const canonical = catalogueUrl(page, status);

  return {
    title: status ? `Catalogue · ${status}` : 'Catalogue',
    description: `Browse authenticated luxury watches${
      status ? ` in ${status} status` : ''
    } from our seller catalogue. Every watch ships with a verified service passport.`,
    alternates: { canonical },
    openGraph: {
      title: 'AllChrono Watch Catalogue',
      description:
        'Browse authenticated luxury watches from our seller catalogue. Every watch ships with a verified service passport.',
      url: canonical,
      type: 'website',
    },
  };
}

export default async function CataloguePage({
  searchParams,
}: {
  searchParams: { page?: string; status?: string };
}) {
  const page = Math.max(1, Number(searchParams.page) || 1);
  const status = VALID_STATUSES.includes(searchParams.status as WatchStatus)
    ? (searchParams.status as WatchStatus)
    : undefined;

  const { data, meta } = await api.listWatches({
    page,
    limit: PAGE_SIZE,
    status,
  });

  const paginationHref = (targetPage: number) => {
    const params = new URLSearchParams();
    if (targetPage > 1) params.set('page', String(targetPage));
    if (status) params.set('status', status);
    const qs = params.toString();
    return qs ? `/?${qs}` : '/';
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'AllChrono Watch Catalogue',
    description:
      'Authenticated luxury watches with an escrow-backed trade and a verified service passport.',
    numberOfItems: meta.total,
    itemListElement: data.map((watch: Watch, index: number) => ({
      '@type': 'ListItem',
      position: (page - 1) * PAGE_SIZE + index + 1,
      item: {
        '@type': 'Product',
        name: `${watch.brand} ${watch.model}`,
        brand: { '@type': 'Brand', name: watch.brand },
        sku: watch.referenceNumber,
        image: watch.photos[0],
        url: `${SITE_URL}/watches/${watch.slug ?? watch.id}`,
        offers: {
          '@type': 'Offer',
          price: watch.askingPrice,
          priceCurrency: 'USD',
          availability: watch.available
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        },
      },
    })),
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section className="mb-8">
        <h1 className="text-3xl font-semibold text-slate-900">
          Watch Catalogue
        </h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Every listing carries an append-only service passport with an
          independently verified hash chain.
        </p>
      </section>

      {data.length === 0 ? (
        <p className="py-12 text-center text-slate-500">
          No watches found. Try a different page or status filter.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((watch) => (
            <WatchCard key={watch.id} watch={watch} />
          ))}
        </div>
      )}

      <nav className="mt-10 flex items-center justify-between text-sm">
        <Link
          href={paginationHref(meta.page - 1)}
          aria-disabled={!meta.hasPrev}
          className={`rounded-md border border-slate-200 bg-white px-4 py-2 ${
            meta.hasPrev ? 'text-slate-700 hover:border-brand-500' : 'cursor-not-allowed text-slate-300'
          }`}
        >
          Previous
        </Link>
        <span className="text-slate-500">
          Page {meta.page} of {meta.totalPages} · {meta.total} watches
        </span>
        <Link
          href={paginationHref(meta.page + 1)}
          aria-disabled={!meta.hasNext}
          className={`rounded-md border border-slate-200 bg-white px-4 py-2 ${
            meta.hasNext ? 'text-slate-700 hover:border-brand-500' : 'cursor-not-allowed text-slate-300'
          }`}
        >
          Next
        </Link>
      </nav>
    </div>
  );
}
