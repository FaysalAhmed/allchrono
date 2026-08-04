export default function CreateListingPage() {
  return (
    <div className="max-w-2xl rounded-lg border border-slate-200 bg-white p-6">
      <h2 className="font-medium text-slate-900">Create a listing</h2>
      <p className="mt-1 text-sm text-slate-500">
        The multi-step create-listing form with optimistic UI lands in the
        listing workstream. This page is a placeholder for that surface.
      </p>
      <dl className="mt-4 grid gap-2 text-sm">
        <div className="rounded border border-dashed border-slate-200 p-3 text-slate-500">
          Step 1 — Reference number, brand, model
        </div>
        <div className="rounded border border-dashed border-slate-200 p-3 text-slate-500">
          Step 2 — Asking price and condition
        </div>
        <div className="rounded border border-dashed border-slate-200 p-3 text-slate-500">
          Step 3 — Photos and serial number
        </div>
      </dl>
    </div>
  );
}
