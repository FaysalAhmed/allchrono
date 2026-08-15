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

export default function WatchCard({ watch }: { watch: Watch }) {
  const statusLabel =
    watch.status === 'AVAILABLE'
      ? 'Available'
      : watch.status === 'IN_TRADE'
        ? 'In trade'
        : 'Sold';

  return (
    <Link
      href={`/watches/${watch.slug ?? watch.id}`}
      className="group flex flex-col overflow-hidden rounded border border-[#EAEAEA] bg-white transition-all duration-300 hover:-translate-y-1 hover:border-brand-gold-muted/50 hover:shadow-chrono-elevated"
    >
      {/* Watch Photo & Badges */}
      <div className="relative flex aspect-[4/3] items-center justify-center bg-gradient-to-b from-brand-paper to-slate-100 overflow-hidden">
        {watch.photos[0] ? (
          <Image
            src={watch.photos[0]}
            alt={`${watch.brand} ${watch.model}`}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-400 gap-1">
            <svg className="h-10 w-10 stroke-1" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span className="text-xs uppercase tracking-wider font-medium font-mono">No photo available</span>
          </div>
        )}

        {/* Passport Ledger Verified Badge */}
        {watch.passport && (
          <div className="absolute top-2.5 left-2.5 flex items-center gap-1 rounded bg-brand-emerald-deep/90 backdrop-blur-md px-2.5 py-1 text-[10px] font-semibold text-brand-gold border border-brand-gold-muted/30 shadow-sm font-mono">
            <svg className="h-3 w-3 text-brand-gold" fill="currentColor" viewBox="0 0 20 20">
              <path fillRule="evenodd" d="M2.166 4.999A11.954 11.954 0 0010 1.944 11.954 11.954 0 0017.834 5c.11.65.166 1.32.166 2.001 0 5.225-3.34 9.67-8 11.317C5.34 16.67 2 12.225 2 7c0-.682.057-1.35.166-2.001zm11.541 3.708a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
            </svg>
            Passport Verified
          </div>
        )}
      </div>

      {/* Details Area */}
      <div className="flex flex-1 flex-col gap-1.5 p-5 bg-white">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-brand-gold-muted font-body">
            {watch.brand}
          </p>
          <span
            className={`inline-flex items-center rounded px-2 py-0.5 text-[10px] font-semibold font-mono ${
              watch.available
                ? 'bg-emerald-50 text-brand-emerald-deep border border-emerald-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            {statusLabel}
          </span>
        </div>

        <h2 className="font-display text-xl font-normal text-brand-emerald-deep transition-colors group-hover:text-brand-gold-muted leading-tight">
          {watch.model}
        </h2>

        <p className="text-xs text-slate-500 font-normal font-sans">
          Ref {watch.referenceNumber} · {watch.condition}
        </p>

        <div className="mt-4 pt-3 border-t border-[#EAEAEA] flex items-baseline justify-between">
          <div>
            <span className="text-[10px] text-slate-400 block uppercase tracking-wider font-semibold font-body">Asking Price</span>
            <span className="font-display text-2xl font-semibold text-brand-emerald-deep tracking-tight">
              {formatPrice(watch.askingPrice)}
            </span>
          </div>
          <span className="text-xs text-brand-emerald-deep font-semibold flex items-center gap-1 group-hover:text-brand-gold-muted group-hover:translate-x-0.5 transition-all">
            View Details
            <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </span>
        </div>
      </div>
    </Link>
  );
}
