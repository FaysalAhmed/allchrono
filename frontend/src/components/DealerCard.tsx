import type { Watch } from '@/lib/api';

export default function DealerCard({ seller }: { seller: Watch['seller'] }) {
  const verified = seller.kycStatus === 'VERIFIED';

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <div
            aria-hidden="true"
            className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-100 font-semibold text-brand-700"
          >
            {seller.firstName[0]}
            {seller.lastName[0]}
          </div>
          <div>
            <p className="font-medium text-slate-900">
              {seller.firstName} {seller.lastName}
            </p>
            {seller.location && (
              <p className="text-sm text-slate-500">{seller.location}</p>
            )}
          </div>
        </div>
        <span
          role="status"
          className={`rounded-full px-2.5 py-1 text-xs font-medium ${
            verified
              ? 'bg-green-100 text-green-700'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {verified ? 'Verified dealer' : 'Dealer'}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <dt className="text-xs text-slate-500">Shipping SLA</dt>
          <dd className="font-medium text-slate-900">Ships within 48h</dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Protection</dt>
          <dd className="font-medium text-slate-900">Escrow secured</dd>
        </div>
      </dl>
    </div>
  );
}
