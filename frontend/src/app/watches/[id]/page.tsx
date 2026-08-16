import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatPrice } from '@/components/WatchCard';
import BuyButton from '@/components/BuyButton';
import WatchGallery from '@/components/WatchGallery';
import SpecificationsMatrix from '@/components/SpecificationsMatrix';
import { api } from '@/lib/api';
import { computePriceBreakdown } from '@/lib/pricing';
import type { LedgerEntry, Watch } from '@/lib/api';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: { id: string };
}): Promise<Metadata> {
  try {
    const watch = await api.getWatch(params.id);
    return {
      title: `${watch.brand} ${watch.model}`,
      description: `${watch.brand} ${watch.model} — ref ${watch.referenceNumber}, ${watch.condition} condition. Verified with a service passport on AllChrono.`,
    };
  } catch {
    return { title: 'Watch not found' };
  }
}

const ENTRY_TYPE_LABELS: Record<string, string> = {
  CREATED: 'Passport created',
  AUTHENTICATED: 'Authenticated',
  RE_AUTHENTICATED: 'Re-authenticated',
  SERVICED: 'Serviced',
  TRANSFERRED: 'Ownership transferred',
};

export default async function WatchDetailPage({
  params,
}: {
  params: { id: string };
}) {
  let watch: Watch;
  try {
    watch = await api.getWatch(params.id);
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

  const price = computePriceBreakdown(watch.askingPrice);
  const sellerVerified = watch.seller.kycStatus === 'VERIFIED';

  return (
    <div>
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-slate-500">
        <ol className="flex flex-wrap items-center gap-1">
          <li>
            <Link href="/" className="hover:text-brand-600">
              Home
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li>
            <Link href="/" className="hover:text-brand-600">
              Luxury Watches
            </Link>
          </li>
          <li aria-hidden="true">›</li>
          <li className="text-slate-700">{watch.brand}</li>
          <li aria-hidden="true">›</li>
          <li className="text-slate-900">{watch.model}</li>
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-2">
        <section>
          <WatchGallery
            photos={watch.photos}
            alt={`${watch.brand} ${watch.model}`}
          />
        </section>

        <section className="flex flex-col gap-5">
          <div>
            <p className="text-sm uppercase tracking-wide text-slate-500">
              {watch.brand}
            </p>
            <h1 className="text-3xl font-semibold text-slate-900">
              {watch.model}
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Reference {watch.referenceNumber}
              {watch.yearOfProduction
                ? ` · ${watch.yearOfProduction}`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              {watch.condition}
            </span>
            {!watch.available && (
              <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-700">
                {watch.status === 'SOLD' ? 'Sold' : 'In trade'}
              </span>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-baseline justify-between">
              <p className="text-3xl font-semibold text-slate-900">
                {formatPrice(watch.askingPrice)}
              </p>
              <p className="text-sm text-slate-500">USD</p>
            </div>
            <dl className="mt-4 space-y-1 border-t border-slate-100 pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">Asking price</dt>
                <dd className="font-medium text-slate-900">
                  {formatPrice(price.gross)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-500">Platform commission (7%)</dt>
                <dd className="font-medium text-slate-900">
                  −{formatPrice(price.commission)}
                </dd>
              </div>
              <div className="flex justify-between border-t border-slate-100 pt-2">
                <dt className="font-medium text-slate-700">Seller receives</dt>
                <dd className="font-semibold text-slate-900">
                  {formatPrice(price.sellerReceives)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="flex flex-col gap-3">
            {watch.available ? (
              <>
                <BuyButton watchId={watch.id} />
                <p className="text-xs text-slate-500">
                  Escrow-secured checkout. Funds are only released to the seller
                  after you confirm delivery of the authenticated watch.
                </p>
              </>
            ) : (
              <p className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
                This watch is no longer available for purchase.
              </p>
            )}
          </div>

          <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-4">
            <div
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-lg font-semibold ${
                sellerVerified
                  ? 'bg-green-100 text-green-700'
                  : 'bg-slate-100 text-slate-500'
              }`}
              aria-hidden="true"
            >
              {watch.seller.firstName.charAt(0)}
              {watch.seller.lastName.charAt(0)}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium text-slate-900">
                {watch.seller.firstName} {watch.seller.lastName}
              </p>
              <p className="flex items-center gap-1 text-xs text-slate-500">
                {sellerVerified ? (
                  <>
                    <span
                      className="inline-block h-3 w-3 rounded-full bg-green-500"
                      aria-hidden="true"
                    />
                    Verified AllChrono dealer
                  </>
                ) : (
                  'AllChrono seller'
                )}
              </p>
            </div>
            <p className="text-right text-xs text-slate-500">
              Ships within
              <br />
              <span className="font-medium text-slate-700">
                3 business days
              </span>
            </p>
          </div>
        </section>
      </div>

      <section className="mt-12">
        <h2 className="mb-4 text-xl font-semibold text-slate-900">
          Specifications
        </h2>
        <SpecificationsMatrix watch={watch} />
      </section>

      <section className="mt-12">
        <h2 className="mb-4 text-xl font-semibold text-slate-900">
          Cryptographic Service Passport
        </h2>
        {passport ? (
          <PassportChain
            serial={passport.serial}
            verified={passport.verified}
            entries={passport.entries}
          />
        ) : (
          <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500">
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
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4">
        <p className="font-mono text-sm text-slate-600">{serial}</p>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            verified ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}
        >
          <span
            className={`inline-block h-2 w-2 rounded-full ${
              verified ? 'bg-green-500' : 'bg-red-500'
            }`}
            aria-hidden="true"
          />
          {verified ? 'Chain verified' : 'Chain integrity FAILED'}
        </span>
      </div>
      {entries.length === 0 ? (
        <p className="p-4 text-sm text-slate-500">No ledger entries yet.</p>
      ) : (
        <ol className="relative ml-6 border-l border-slate-200 py-4 pr-4">
          {entries.map((entry, index) => (
            <li key={entry.id} className="relative pl-6 pb-6 last:pb-0">
              <span
                aria-hidden="true"
                className={`absolute -left-[7px] top-1 h-3.5 w-3.5 rounded-full border-2 border-white ${
                  verified ? 'bg-brand-600' : 'bg-red-500'
                }`}
              />
              <div className="flex flex-col gap-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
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
                <p className="truncate font-mono text-xs text-slate-400" title={entry.prevHash}>
                  prev: {entry.prevHash}
                </p>
                <p className="truncate font-mono text-xs text-slate-500" title={entry.thisHash}>
                  this: {entry.thisHash}
                </p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
