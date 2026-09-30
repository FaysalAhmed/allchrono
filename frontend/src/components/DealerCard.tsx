'use client';

import Link from 'next/link';
import type { DealerListItem } from '@/lib/api';

export function DealerInitials({
  firstName,
  lastName,
}: {
  firstName: string;
  lastName: string;
}) {
  return (
    <div className="h-12 w-12 rounded-full bg-brand-emerald-deep text-brand-gold flex items-center justify-center font-bold font-serif text-lg shrink-0">
      {firstName?.[0] ?? 'D'}
      {lastName?.[0] ?? ''}
    </div>
  );
}

export default function DealerCard({ dealer }: { dealer: DealerListItem }) {
  const kycBadge =
    dealer.kycStatus === 'VERIFIED'
      ? 'bg-emerald-100 text-emerald-700 border-emerald-200'
      : dealer.kycStatus === 'REJECTED'
        ? 'bg-red-100 text-red-700 border-red-200'
        : 'bg-amber-100 text-amber-700 border-amber-200';

  return (
    <Link
      href={`/dealers/${dealer.id}`}
      className="group block rounded border border-[#EAEAEA] bg-white p-5 shadow-sm transition-all hover:shadow-md hover:border-brand-emerald-deep/30"
    >
      <div className="flex items-start gap-4">
        <DealerInitials
          firstName={dealer.firstName}
          lastName={dealer.lastName}
        />
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-lg font-normal text-brand-emerald-deep group-hover:underline truncate">
            {dealer.firstName} {dealer.lastName}
          </h3>
          {dealer.location && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-brand-stone font-sans">
              <svg
                className="h-3 w-3 shrink-0"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                />
              </svg>
              {dealer.location}
            </p>
          )}
        </div>
        <span
          className={`shrink-0 rounded border px-2 py-0.5 text-[10px] font-semibold font-mono ${kycBadge}`}
        >
          {dealer.kycStatus}
        </span>
      </div>

      {dealer.bio && (
        <p className="mt-3 text-xs text-slate-600 font-sans line-clamp-2 leading-relaxed">
          {dealer.bio}
        </p>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-sans text-brand-stone">
        <span className="font-medium text-brand-ink">
          {dealer.watchCount} {dealer.watchCount === 1 ? 'listing' : 'listings'}
        </span>
        <span className="text-brand-emerald-deep font-semibold group-hover:underline">
          View Profile &rarr;
        </span>
      </div>
    </Link>
  );
}
