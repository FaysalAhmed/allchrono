import type { Metadata } from 'next';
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
  params: { id: string };
}): Promise<Metadata> {
  try {
    const watch = await api.getWatch(params.id);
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
  params: { id: string };
}) {
  let watch;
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
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <section>
        <div className="flex aspect-square items-center justify-center overflow-hidden rounded-lg border border-slate-200 bg-white">
          {watch.photos[0] ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={watch.photos[0]}
              alt={`${watch.brand} ${watch.model}`}
              className="h-full w-full object-cover"
            />
          ) : (
            <span className="text-sm text-slate-400">No photo</span>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <div>
          <p className="text-sm uppercase tracking-wide text-slate-500">
            {watch.brand} · Ref {watch.referenceNumber}
          </p>
          <h1 className="text-3xl font-semibold text-slate-900">
            {watch.model}
          </h1>
        </div>

        <p className="text-2xl font-semibold text-slate-900">
          {formatPrice(watch.askingPrice)}
        </p>

        {watch.available && <BuyButton watchId={watch.id} />}

        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-white p-4 text-sm">
          <div>
            <dt className="text-slate-500">Condition</dt>
            <dd className="font-medium text-slate-900">{watch.condition}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Serial</dt>
            <dd className="font-mono text-slate-900">{watch.serialNumber}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Seller</dt>
            <dd className="text-slate-900">
              {watch.seller.firstName} {watch.seller.lastName}
            </dd>
          </div>
          <div>
            <dt className="text-slate-500">Status</dt>
            <dd className="text-slate-900">{watch.status}</dd>
          </div>
        </dl>
      </section>

      <section className="lg:col-span-2">
        <h2 className="mb-4 text-xl font-semibold text-slate-900">
          Service Passport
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
