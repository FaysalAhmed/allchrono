import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { formatPrice } from '@/components/WatchCard';
import BuyButton from '@/components/BuyButton';
import WatchGallery from '@/components/WatchGallery';
import PriceBreakdown from '@/components/PriceBreakdown';
import DealerCard from '@/components/DealerCard';
import SpecificationsMatrix from '@/components/SpecificationsMatrix';
import PassportTimeline from '@/components/PassportTimeline';
import { api } from '@/lib/api';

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

  const conditionBadgeColor =
    watch.condition === 'Like new' || watch.condition === 'Excellent'
      ? 'bg-green-100 text-green-700'
      : 'bg-amber-100 text-amber-700';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <nav aria-label="Breadcrumb" className="mb-6">
        <ol className="flex flex-wrap items-center gap-1.5 text-sm text-slate-500">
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
          <li aria-current="page" className="font-medium text-slate-900">
            {watch.model}
          </li>
        </ol>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <WatchGallery
          photos={watch.photos}
          brand={watch.brand}
          model={watch.model}
        />

        <section className="flex flex-col gap-4">
          <div>
            <p className="text-sm uppercase tracking-wide text-slate-500">
              {watch.brand} · Ref {watch.referenceNumber}
            </p>
            <h1 className="mt-1 text-3xl font-semibold text-slate-900">
              {watch.model}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                {watch.condition}
              </span>
              {watch.yearOfProduction && (
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                  {watch.yearOfProduction}
                </span>
              )}
              <span
                className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${conditionBadgeColor}`}
              >
                {watch.status === 'AVAILABLE'
                  ? 'Available now'
                  : watch.status === 'IN_TRADE'
                    ? 'In trade'
                    : 'Sold'}
              </span>
            </div>
          </div>

          <p className="text-3xl font-semibold text-slate-900">
            {formatPrice(watch.askingPrice)}
          </p>

          <PriceBreakdown gross={watch.askingPrice} />

          {watch.available ? (
            <BuyButton
              watchId={watch.id}
              label="Buy Now with Escrow Security"
            />
          ) : (
            <p className="rounded-md bg-slate-100 px-4 py-3 text-sm text-slate-600">
              This watch is currently unavailable.
            </p>
          )}

          <DealerCard seller={watch.seller} />

          <dl className="grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-white p-4 text-sm">
            <div>
              <dt className="text-slate-500">Serial</dt>
              <dd className="font-mono text-slate-900">{watch.serialNumber}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Passport</dt>
              <dd className="text-slate-900">
                {watch.passport ? watch.passport.serialNumber : '—'}
              </dd>
            </div>
          </dl>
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
          Service Passport
        </h2>
        {passport ? (
          <PassportTimeline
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
