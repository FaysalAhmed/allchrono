import Link from 'next/link';

export default function SellerDashboardPage() {
  return (
    <div className="grid gap-6 md:grid-cols-3">
      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="font-medium text-slate-900">Listings</h2>
        <p className="mt-1 text-sm text-slate-500">
          Create and manage watch listings. Each listing generates a service
          passport.
        </p>
        <Link
          href="/seller/list/new"
          className="mt-4 inline-block rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
        >
          Create listing
        </Link>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="font-medium text-slate-900">Trades</h2>
        <p className="mt-1 text-sm text-slate-500">
          State-aware trade actions, net payouts, commission, and shipment
          SLAs.
        </p>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-6">
        <h2 className="font-medium text-slate-900">Payouts</h2>
        <p className="mt-1 text-sm text-slate-500">
          Funds reach your balance only after a trade is released. Commission
          is fixed at 7%.
        </p>
      </section>

      <p className="text-sm text-slate-500 md:col-span-3">
        Authentication, role guards, and live trade data land in the upcoming
        identity and trading workstreams. This scaffold establishes the routing
        surface.
      </p>
    </div>
  );
}
