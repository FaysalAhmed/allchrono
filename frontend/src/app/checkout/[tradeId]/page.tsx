import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Checkout',
};

export default function CheckoutPage({
  params,
}: {
  params: { tradeId: string };
}) {
  return (
    <div className="max-w-2xl rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="font-medium text-slate-900">Checkout</h2>
      <p className="mt-1 text-sm text-slate-500">
        The authenticated checkout flow with client-side idempotency and the
        post-purchase dispute / release view lands in the buying workstream.
      </p>
      <dl className="mt-4 grid gap-2 text-sm">
        <div className="rounded border border-dashed border-slate-200 p-3 text-slate-500">
          Trade reference: {params.tradeId}
        </div>
        <div className="rounded border border-dashed border-slate-200 p-3 text-slate-500">
          Escrow funding uses an Idempotency-Key to prevent double-funding
        </div>
        <div className="rounded border border-dashed border-slate-200 p-3 text-slate-500">
          Dispute window countdown after delivery
        </div>
      </dl>
    </div>
  );
}
