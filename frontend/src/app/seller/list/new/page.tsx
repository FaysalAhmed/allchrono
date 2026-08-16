'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, CreateWatchDto } from '@/lib/api';

export default function CreateListingPage() {
  const router = useRouter();

  // Multi-step state (1, 2, 3)
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Form Fields
  const [referenceNumber, setReferenceNumber] = useState('');
  const [brand, setBrand] = useState('');
  const [model, setModel] = useState('');
  const [askingPrice, setAskingPrice] = useState('');
  const [condition, setCondition] = useState('MINT');
  const [serialNumber, setSerialNumber] = useState('');
  const [photosInput, setPhotosInput] = useState(
    'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800',
  );

  // Validation & Submission State
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [optimisticSuccess, setOptimisticSuccess] = useState(false);

  // Step 1 Validation
  const validateStep1 = () => {
    if (!referenceNumber.trim() || !brand.trim() || !model.trim()) {
      setError('Please fill in Reference Number, Brand, and Model.');
      return false;
    }
    setError(null);
    return true;
  };

  // Step 2 Validation
  const validateStep2 = () => {
    const price = parseFloat(askingPrice);
    if (isNaN(price) || price <= 0) {
      setError('Please enter a valid asking price greater than 0.');
      return false;
    }
    setError(null);
    return true;
  };

  // Step 3 Validation & Submit
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serialNumber.trim()) {
      setError('Please enter the watch serial number.');
      return;
    }

    const photos = photosInput
      .split(',')
      .map((p) => p.trim())
      .filter((p) => p.length > 0);

    const dto: CreateWatchDto = {
      referenceNumber: referenceNumber.trim(),
      brand: brand.trim(),
      model: model.trim(),
      askingPrice: parseFloat(askingPrice),
      condition,
      serialNumber: serialNumber.trim(),
      photos:
        photos.length > 0
          ? photos
          : [
              'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800',
            ],
    };

    // Optimistic UI state trigger
    setOptimisticSuccess(true);
    setSubmitting(true);
    setError(null);

    try {
      await api.createWatch(dto);
      // Success! Navigate to seller dashboard with a created flag
      router.push('/seller?created=1');
    } catch (err) {
      // Rollback Path: Server error occurred!
      setOptimisticSuccess(false);
      setSubmitting(false);
      setError(
        err instanceof Error
          ? `Rollback: Listing creation failed on server (${err.message}).`
          : 'Rollback: Server error during creation.',
      );
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              Create Watch Listing
            </h1>
            <p className="text-xs text-slate-500">
              Multi-step listing form with optimistic UI and service passport
              generation.
            </p>
          </div>
          <Link
            href="/seller"
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            &larr; Back to Dashboard
          </Link>
        </div>

        {/* Step Indicator */}
        <div className="mb-8 flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4 text-xs font-medium">
          <div
            className={`flex items-center gap-2 ${step >= 1 ? 'text-brand-600 font-bold' : 'text-slate-400'}`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full ${step >= 1 ? 'bg-brand-600 text-white' : 'bg-slate-100'}`}
            >
              1
            </span>
            Watch Details
          </div>
          <div className="h-0.5 w-12 bg-slate-200" />
          <div
            className={`flex items-center gap-2 ${step >= 2 ? 'text-brand-600 font-bold' : 'text-slate-400'}`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full ${step >= 2 ? 'bg-brand-600 text-white' : 'bg-slate-100'}`}
            >
              2
            </span>
            Pricing & Condition
          </div>
          <div className="h-0.5 w-12 bg-slate-200" />
          <div
            className={`flex items-center gap-2 ${step >= 3 ? 'text-brand-600 font-bold' : 'text-slate-400'}`}
          >
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full ${step >= 3 ? 'bg-brand-600 text-white' : 'bg-slate-100'}`}
            >
              3
            </span>
            Serial & Photos
          </div>
        </div>

        {/* Optimistic UI Banner */}
        {optimisticSuccess && (
          <div className="mb-6 rounded-lg bg-emerald-50 p-4 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center justify-between">
            <span>
              ✓ Optimistic UI: Listing submitted! Creating watch passport...
            </span>
            <span className="animate-spin text-emerald-600">&bull;</span>
          </div>
        )}

        {/* Error / Rollback Alert */}
        {error && (
          <div className="mb-6 rounded-lg bg-red-50 p-4 border border-red-200 text-red-700 text-xs font-medium">
            {error}
          </div>
        )}

        {/* Form Container */}
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* STEP 1 */}
            {step === 1 && (
              <div className="space-y-4">
                <h2 className="text-sm font-bold text-slate-900 border-b pb-2">
                  Step 1: Watch Reference & Identity
                </h2>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Brand <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rolex, Patek Philippe, Audemars Piguet"
                    value={brand}
                    onChange={(e) => setBrand(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Model <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Submariner Date, Royal Oak"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Reference Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 126610LN, 5711/1A"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                </div>

                <div className="flex justify-end pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      if (validateStep1()) setStep(2);
                    }}
                    className="rounded-md bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    Next: Pricing & Condition &rarr;
                  </button>
                </div>
              </div>
            )}

            {/* STEP 2 */}
            {step === 2 && (
              <div className="space-y-4">
                <h2 className="text-sm font-bold text-slate-900 border-b pb-2">
                  Step 2: Asking Price & Condition
                </h2>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Asking Price (USD Gross){' '}
                    <span className="text-red-500">*</span>
                  </label>
                  <div className="relative mt-1 rounded-md shadow-sm">
                    <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-slate-400 text-sm">
                      $
                    </div>
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="14500.00"
                      value={askingPrice}
                      onChange={(e) => setAskingPrice(e.target.value)}
                      className="block w-full rounded-md border border-slate-300 pl-7 pr-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                    />
                  </div>
                  {askingPrice && !isNaN(parseFloat(askingPrice)) && (
                    <p className="mt-1 text-[11px] text-slate-500">
                      Net payout after 7% commission ($
                      {(parseFloat(askingPrice) * 0.07).toFixed(2)}):{' '}
                      <span className="font-semibold text-emerald-600">
                        ${(parseFloat(askingPrice) * 0.93).toFixed(2)}
                      </span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Condition <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 bg-white"
                  >
                    <option value="NEW_UNWORN">New / Unworn</option>
                    <option value="MINT">Mint Condition</option>
                    <option value="EXCELLENT">Excellent</option>
                    <option value="GOOD">Good</option>
                    <option value="FAIR">Fair</option>
                  </select>
                </div>

                <div className="flex justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    &larr; Back
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (validateStep2()) setStep(3);
                    }}
                    className="rounded-md bg-brand-600 px-5 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                  >
                    Next: Serial & Photos &rarr;
                  </button>
                </div>
              </div>
            )}

            {/* STEP 3 */}
            {step === 3 && (
              <div className="space-y-4">
                <h2 className="text-sm font-bold text-slate-900 border-b pb-2">
                  Step 3: Passport Serial Fingerprint & Photos
                </h2>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Watch Serial Number <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. W982347102"
                    value={serialNumber}
                    onChange={(e) => setSerialNumber(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono"
                  />
                  <p className="mt-1 text-[11px] text-slate-500">
                    The serial fingerprint creates the append-only cryptographic
                    Passport.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Photo Image URLs (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={photosInput}
                    onChange={(e) => setPhotosInput(e.target.value)}
                    className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
                  />
                </div>

                <div className="flex justify-between pt-4">
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    &larr; Back
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-md bg-emerald-600 px-6 py-2 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    {submitting
                      ? 'Creating Listing...'
                      : 'Publish Listing & Passport'}
                  </button>
                </div>
              </div>
            )}
          </form>
        </div>
      </div>
    </div>
  );
}
