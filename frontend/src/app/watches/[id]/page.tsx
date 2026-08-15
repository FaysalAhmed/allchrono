import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { formatPrice } from '@/components/WatchCard';
import BuyButton from '@/components/BuyButton';
import { api } from '@/lib/api';
import type { LedgerEntry } from '@/lib/api';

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

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-[1fr_1.2fr]">
        <section>
          <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded border border-[#EAEAEA] bg-brand-paper shadow-sm">
            {watch.photos[0] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={watch.photos[0]}
                alt={`${watch.brand} ${watch.model}`}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="text-sm font-mono text-slate-400">No photo available</span>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-5">
          <div>
            <span className="font-body text-[11px] font-semibold tracking-[0.25em] uppercase text-brand-gold-muted block mb-1">
              {watch.brand} · REF {watch.referenceNumber}
            </span>
            <h1 className="font-display text-4xl font-normal text-brand-emerald-deep leading-tight">
              {watch.model}
            </h1>
          </div>

          <div className="border-y border-[#EAEAEA] py-4 my-1 flex items-baseline justify-between">
            <div>
              <span className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold block">Asking Price</span>
              <p className="font-display text-3xl font-semibold text-brand-emerald-deep tracking-tight">
                {formatPrice(watch.askingPrice)}
              </p>
            </div>
            <span className="text-xs font-mono px-3 py-1 bg-brand-paper rounded border border-[#EAEAEA] text-brand-stone">
              7% Commission Included
            </span>
          </div>

          {watch.available && <BuyButton watchId={watch.id} />}

          <dl className="grid grid-cols-2 gap-4 rounded border border-[#EAEAEA] bg-white p-5 text-sm shadow-sm">
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400 font-semibold font-body">Condition</dt>
              <dd className="font-medium text-brand-emerald-deep mt-0.5">{watch.condition}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400 font-semibold font-body">Serial Number</dt>
              <dd className="font-mono text-brand-emerald-deep mt-0.5">{watch.serialNumber}</dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400 font-semibold font-body">Dealer / Seller</dt>
              <dd className="text-brand-emerald-deep font-medium mt-0.5">
                {watch.seller.firstName} {watch.seller.lastName}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wider text-slate-400 font-semibold font-body">Status</dt>
              <dd className="text-brand-emerald-deep font-mono font-medium mt-0.5">{watch.status}</dd>
            </div>
          </dl>
        </section>

        <section className="lg:col-span-2 mt-4">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-2xl font-normal text-brand-emerald-deep">
              Cryptographic Service Passport
            </h2>
            <span className="text-xs font-mono text-brand-gold-muted">Append-Only SHA-256 Ledger</span>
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
