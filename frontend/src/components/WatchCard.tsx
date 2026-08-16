import Link from 'next/link';
import Image from 'next/image';
import type { Watch } from '@/lib/api';

export function formatPrice(value: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(value);
}

export default function WatchCard({
  watch,
  priority = false,
}: {
  watch: Watch;
  priority?: boolean;
}) {
  const statusLabel =
    watch.status === 'AVAILABLE'
      ? 'Available'
      : watch.status === 'IN_TRADE'
        ? 'In trade'
        : 'Sold';

  return (
    <Link
      href={`/watches/${watch.slug ?? watch.id}`}
      className="group flex flex-col overflow-hidden rounded-lg border border-slate-200 bg-white transition-shadow hover:shadow-md"
    >
      <div className="relative flex aspect-[4/3] items-center justify-center bg-slate-100 text-slate-400">
        {watch.photos[0] ? (
          <Image
            src={watch.photos[0]}
            alt={`${watch.brand} ${watch.model}`}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            priority={priority}
            className="object-cover"
          />
        ) : (
          <span className="text-sm">No photo</span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <p className="text-xs uppercase tracking-wide text-slate-500">
          {watch.brand}
        </p>
        <h2 className="font-medium text-slate-900 group-hover:text-brand-600">
          {watch.model}
        </h2>
        <p className="text-xs text-slate-500">
          Ref {watch.referenceNumber} · {watch.condition}
        </p>
        <div className="mt-2 flex items-center justify-between">
          <span className="font-semibold text-slate-900">
            {formatPrice(watch.askingPrice)}
          </span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              watch.available
                ? 'bg-green-100 text-green-700'
                : 'bg-slate-100 text-slate-600'
            }`}
          >
            {statusLabel}
          </span>
        </div>
      </div>
    </Link>
  );
}
