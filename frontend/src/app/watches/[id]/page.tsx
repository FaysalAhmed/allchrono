import type { Metadata } from 'next';
import Link from 'next/link';
import WatchImage from '@/components/WatchImage';
import { notFound } from 'next/navigation';
import { formatPrice } from '@/components/WatchCard';
import BuyButton from '@/components/BuyButton';
import { api } from '@/lib/api';
import type { LedgerEntry } from '@/lib/api';

export const dynamic = 'force-dynamic';

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  try {
    const watch = await api.getWatch(id);
    const canonical = `${SITE_URL}/watches/${watch.slug ?? watch.id}`;
    const description = `${watch.brand} ${watch.model} — ref ${watch.referenceNumber}, ${watch.condition} condition. Verified with a service passport on AllChrono.`;
    return {
      title: `${watch.brand} ${watch.model}`,
      description,
      alternates: { canonical },
      openGraph: {
        title: `${watch.brand} ${watch.model} | AllChrono`,
        description,
        url: canonical,
        type: 'website',
        images: watch.photos[0] ? [{ url: watch.photos[0] }] : undefined,
      },
    };
  } catch {
    return { title: 'Watch not found' };
  }
}

const ENTRY_TYPE_LABELS: Record<string, string> = {
  AUTHENTICATED: 'Authenticated',
  RE_AUTHENTICATED: 'Re-authenticated',
  SERVICED: 'Serviced',
  TRANSFERRED: 'Ownership transferred',
};

export default async function WatchDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  let watch;
  try {
    watch = await api.getWatch(id);
  } catch {
    notFound();
  }

  let passport;
  try {
    passport = watch.passport
      ? await api.getPassportBySerial(watch.passport.serialNumber)
      : null;
  } catch {
    passport = null;
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${watch.brand} ${watch.model}`,
    brand: { '@type': 'Brand', name: watch.brand },
    sku: watch.referenceNumber,
    mpn: watch.referenceNumber,
    description: `${watch.brand} ${watch.model} — ref ${watch.referenceNumber}, ${watch.condition} condition. Verified with a service passport on AllChrono.`,
    image: watch.photos[0] ? [watch.photos[0]] : undefined,
    condition: 'https://schema.org/UsedCondition',
    offers: {
      '@type': 'Offer',
      url: `${SITE_URL}/watches/${watch.slug ?? watch.id}`,
      price: watch.askingPrice,
      priceCurrency: 'USD',
      availability: watch.available
        ? 'https://schema.org/InStock'
        : 'https://schema.org/OutOfStock',
    },
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {/* Chrono24 Style Breadcrumb Trail */}
      <nav className="mb-6 flex items-center gap-2 text-xs text-brand-stone font-body">
        <Link href="/" className="hover:text-brand-emerald-deep transition-colors">Home</Link>
        <span>/</span>
        <Link href="/#catalogue" className="hover:text-brand-emerald-deep transition-colors">Watches</Link>
        <span>/</span>
        <Link href={`/?q=${encodeURIComponent(watch.brand)}#catalogue`} className="hover:text-brand-emerald-deep transition-colors">{watch.brand}</Link>
        <span>/</span>
        <span className="text-brand-emerald-deep font-medium">{watch.model}</span>
      </nav>

      {/* Main Grid: Gallery Left, Pricing & Purchase Right */}
      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] mb-12">
        {/* Left Column: Photo Gallery & Badges */}
        <section className="space-y-4">
          <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded border border-[#EAEAEA] bg-brand-paper shadow-sm group">
            <WatchImage
              src={watch.photos?.[0]}
              alt={`${watch.brand} ${watch.model}`}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
            
            {/* Authenticated Passport Badge */}
            {watch.passport && (
              <div className="absolute top-4 left-4 flex items-center gap-1.5 rounded bg-brand-emerald-deep px-3 py-1.5 text-xs font-semibold text-brand-gold border border-brand-gold-muted/40 shadow-md font-mono">
                <span className="h-2 w-2 rounded-full bg-brand-gold animate-pulse"></span>
                <span>AUTHENTICATED PASSPORT</span>
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Title, Pricing & Buyer Protection Card */}
        <section className="flex flex-col gap-6">
          <div>
            <span className="font-body text-xs font-bold tracking-[0.25em] uppercase text-brand-gold-muted block mb-1">
              {watch.brand} · REF {watch.referenceNumber}
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-normal text-brand-emerald-deep leading-tight">
              {watch.model}
            </h1>
            <p className="text-xs text-brand-stone font-mono mt-1">Serial: {watch.serialNumber}</p>
          </div>

          {/* Pricing & Escrow Card */}
          <div className="rounded border border-[#EAEAEA] bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-baseline justify-between border-b border-[#EAEAEA] pb-4">
              <div>
                <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block font-sans">Offered Price</span>
                <p className="font-display text-4xl font-semibold text-brand-emerald-deep tracking-tight">
                  {formatPrice(watch.askingPrice)}
                </p>
              </div>
              <div className="text-right">
                <span className="inline-block rounded bg-brand-paper px-2.5 py-1 text-xs font-mono font-medium text-brand-emerald-deep border border-[#EAEAEA]">
                  7% Commission Included
                </span>
                <p className="text-[10px] text-brand-stone mt-1 font-mono">Gross Listing Model</p>
              </div>
            </div>

            {/* Buyer Protection Guarantee */}
            <div className="rounded bg-brand-paper p-3.5 border border-emerald-900/10 flex items-start gap-3">
              <svg className="h-5 w-5 text-brand-gold shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <div className="text-xs text-brand-ink space-y-0.5 font-sans">
                <strong className="font-semibold text-brand-emerald-deep block">Chrono24-Grade Buyer Protection</strong>
                <p className="text-slate-600 leading-normal">
                  Funds held in secure escrow until watchmaker authentication passes and carrier delivery SLA is confirmed.
                </p>
              </div>
            </div>

            {/* Buy CTA Button */}
            {watch.available ? (
              <BuyButton watchId={watch.id} />
            ) : (
              <div className="w-full rounded bg-slate-100 py-3.5 text-center text-sm font-semibold text-slate-500 font-sans border border-slate-200">
                Currently In Trade / Sold
              </div>
            )}

            {/* Seller Info Card */}
            <div className="pt-3 border-t border-[#EAEAEA] flex items-center justify-between text-xs font-sans text-brand-stone">
              <Link
                href={`/dealers/${watch.seller.id}`}
                className="flex items-center gap-2 group/seller"
              >
                <div className="h-7 w-7 rounded-full bg-brand-emerald-deep text-brand-gold flex items-center justify-center font-bold font-serif">
                  {watch.seller.firstName?.[0] ?? 'S'}
                </div>
                <div>
                  <span className="font-semibold text-brand-emerald-deep block group-hover/seller:underline">
                    {watch.seller.firstName} {watch.seller.lastName}
                  </span>
                  <span className="text-[10px] text-emerald-700 font-medium">Verified Dealer · View Profile</span>
                </div>
              </Link>
              <span className="font-mono text-[11px] text-brand-gold-muted bg-brand-paper px-2 py-1 rounded">
                48h Dispatch Guarantee
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Technical Specifications Section */}
      <section className="mb-12">
        <h2 className="font-display text-2xl font-normal text-brand-emerald-deep mb-6 border-b border-[#EAEAEA] pb-3">
          Watch Specifications & Details
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-white p-6 rounded border border-[#EAEAEA] shadow-sm text-sm font-sans">
          <div className="space-y-3">
            <h3 className="font-semibold text-brand-emerald-deep text-xs uppercase tracking-wider font-mono border-b border-slate-100 pb-1">
              Basic Info
            </h3>
            <div className="grid grid-cols-2 text-xs py-1">
              <span className="text-slate-400 font-body">Brand</span>
              <span className="font-medium text-brand-ink">{watch.brand}</span>
            </div>
            <div className="grid grid-cols-2 text-xs py-1 border-t border-slate-50">
              <span className="text-slate-400 font-body">Model</span>
              <span className="font-medium text-brand-ink">{watch.model}</span>
            </div>
            <div className="grid grid-cols-2 text-xs py-1 border-t border-slate-50">
              <span className="text-slate-400 font-body">Reference Number</span>
              <span className="font-mono font-medium text-brand-ink">{watch.referenceNumber}</span>
            </div>
            <div className="grid grid-cols-2 text-xs py-1 border-t border-slate-50">
              <span className="text-slate-400 font-body">Condition</span>
              <span className="font-medium text-brand-emerald-deep">{watch.condition}</span>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="font-semibold text-brand-emerald-deep text-xs uppercase tracking-wider font-mono border-b border-slate-100 pb-1">
              Authentication & Escrow State
            </h3>
            <div className="grid grid-cols-2 text-xs py-1">
              <span className="text-slate-400 font-body">Serial Number</span>
              <span className="font-mono font-medium text-brand-ink">{watch.serialNumber}</span>
            </div>
            <div className="grid grid-cols-2 text-xs py-1 border-t border-slate-50">
              <span className="text-slate-400 font-body">Listing Status</span>
              <span className="font-mono font-medium text-emerald-800">{watch.status}</span>
            </div>
            <div className="grid grid-cols-2 text-xs py-1 border-t border-slate-50">
              <span className="text-slate-400 font-body">Escrow Protocol</span>
              <span className="font-medium text-brand-ink">Automated Release on Delivery</span>
            </div>
            <div className="grid grid-cols-2 text-xs py-1 border-t border-slate-50">
              <span className="text-slate-400 font-body">Ledger Chain</span>
              <span className="font-mono text-brand-gold-muted font-medium">SHA-256 Cryptographic</span>
            </div>
          </div>
        </div>
      </section>

      {/* Cryptographic Service Passport Ledger History */}
      <section>
        <div className="flex items-center justify-between mb-4 border-b border-[#EAEAEA] pb-3">
          <h2 className="font-display text-2xl font-normal text-brand-emerald-deep">
            Cryptographic Service Passport
          </h2>
          <span className="text-xs font-mono text-brand-gold-muted bg-brand-paper px-3 py-1 rounded border border-[#EAEAEA]">
            Append-Only SHA-256 Ledger
          </span>
        </div>
        {passport ? (
          <PassportChain
            serial={passport.serial}
            verified={passport.verified}
            entries={passport.entries}
          />
        ) : (
          <p className="rounded border border-[#EAEAEA] bg-white p-5 text-sm text-slate-500 font-sans">
            Passport history is unavailable for this watch.
          </p>
        )}
      </section>
    </div>
  );
}

function PassportChain({
  serial,
  verified,
  entries,
}: {
  serial: string;
  verified: boolean;
  entries: LedgerEntry[];
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 p-4">
        <p className="font-mono text-sm text-slate-600">{serial}</p>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            verified ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}
        >
          {verified ? 'Chain verified' : 'Chain integrity FAILED'}
        </span>
      </div>
      <ol className="divide-y divide-slate-100">
        {entries.map((entry, index) => (
          <li key={entry.id} className="flex flex-col gap-1 p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-900">
                {ENTRY_TYPE_LABELS[entry.type] ?? entry.type}
              </span>
              <span className="text-xs text-slate-400">
                #{index + 1} · {new Date(entry.createdAt).toLocaleDateString()}
              </span>
            </div>
            {Object.keys(entry.payload).length > 0 && (
              <pre className="overflow-x-auto rounded bg-slate-50 p-2 text-xs text-slate-600">
                {JSON.stringify(entry.payload, null, 2)}
              </pre>
            )}
            <p className="truncate font-mono text-xs text-slate-400">
              thisHash: {entry.thisHash}
            </p>
          </li>
        ))}
      </ol>
      {entries.length === 0 && (
        <p className="p-4 text-sm text-slate-500">No ledger entries yet.</p>
      )}
    </div>
  );
}
