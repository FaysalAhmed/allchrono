'use client';

import { useEffect, useState } from 'react';
import { RequireAuth } from '@/components/RequireAuth';
import { api, getAuthToken, type Trade } from '@/lib/api';

function AuthenticatorDashboard() {
  const [trades, setTrades] = useState<Trade[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedTrade, setSelectedTrade] = useState<Trade | null>(null);
  const [verdict, setVerdict] = useState<'PASS' | 'FAIL'>('PASS');
  const [notes, setNotes] = useState('');
  const [photoHashes, setPhotoHashes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const fetchTrades = async () => {
    try {
      setLoading(true);
      const token = getAuthToken() ?? undefined;
      const data = await api.listTrades(token);
      setTrades(Array.isArray(data) ? (data as unknown as Trade[]) : []);
    } catch {
      setFeedback({ type: 'error', message: 'Failed to load trades.' });
      setTrades([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrades();
  }, []);

  const handleRecordVerdict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTrade) return;

    try {
      setSubmitting(true);
      setFeedback(null);
      const token = getAuthToken() ?? undefined;
      const parsedHashes = photoHashes
        .split(',')
        .map((h) => h.trim())
        .filter(Boolean);

      await api.recordAuthVerdict(
        selectedTrade.id,
        {
          verdict,
          notes: notes || undefined,
          photoHashes: parsedHashes.length > 0 ? parsedHashes : undefined,
        },
        token,
      );

      setFeedback({
        type: 'success',
        message: `Verdict recorded successfully! Trade ${selectedTrade.id.slice(0, 8)} is now ${verdict === 'PASS' ? 'AUTH_PASSED' : 'AUTH_FAILED'}.`,
      });
      setSelectedTrade(null);
      setNotes('');
      setPhotoHashes('');
      await fetchTrades();
    } catch (err) {
      setFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Failed to record verdict.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const pendingTrades = (trades || []).filter(
    (t) => t?.state === 'PENDING_AUTH',
  );
  const otherTrades = (trades || []).filter((t) => t?.state !== 'PENDING_AUTH');

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div>
        <h1 className="text-3xl font-semibold text-slate-900">
          Authenticator Console
        </h1>
        <p className="mt-1 text-slate-600">
          Inspect pending timepieces and record cryptographic authentication
          verdicts.
        </p>
      </div>

      {feedback && (
        <div
          className={`rounded-lg p-4 text-sm ${
            feedback.type === 'success'
              ? 'bg-green-50 text-green-700 border border-green-200'
              : 'bg-red-50 text-red-700 border border-red-200'
          }`}
        >
          {feedback.message}
        </div>
      )}

      {loading ? (
        <div className="rounded-lg border border-slate-200 bg-white p-8 text-center text-slate-500">
          Loading trades...
        </div>
      ) : (
        <>
          {/* Pending Inspection Section */}
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">
              Pending Inspection ({pendingTrades.length})
            </h2>

            {pendingTrades.length === 0 ? (
              <div className="rounded-lg border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                No trades currently awaiting physical authentication inspection.
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {pendingTrades.map((trade) => (
                  <div
                    key={trade.id}
                    className="flex flex-col justify-between rounded-lg border border-amber-200 bg-amber-50/40 p-5"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                          {trade.state}
                        </span>
                        <span className="font-mono text-xs text-slate-400">
                          ID: {trade.id.slice(0, 8)}...
                        </span>
                      </div>
                      <h3 className="font-medium text-slate-900">
                        {trade.watch
                          ? `${trade.watch.brand} ${trade.watch.model}`
                          : 'Watch Inspection'}
                      </h3>
                      {trade.watch && (
                        <p className="text-xs text-slate-600">
                          Ref: {trade.watch.referenceNumber} · Serial:{' '}
                          {trade.watch.serialNumber}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTrade(trade);
                        setNotes(
                          'Movement, case, and dial confirmed authentic.',
                        );
                      }}
                      className="mt-4 rounded-md bg-brand-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-brand-700"
                    >
                      Authenticate Watch
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Modal / Form for Verdict Submission */}
          {selectedTrade && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
              <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
                <div className="flex items-center justify-between border-b border-slate-100 pb-4">
                  <h3 className="text-lg font-semibold text-slate-900">
                    Record Authentication Verdict
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelectedTrade(null)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                </div>

                <form
                  onSubmit={handleRecordVerdict}
                  className="mt-4 space-y-4 text-sm"
                >
                  <div className="rounded-lg bg-slate-50 p-3 text-xs text-slate-600 space-y-1">
                    <p className="font-medium text-slate-900">
                      Trade #{selectedTrade.id}
                    </p>
                    {selectedTrade.watch && (
                      <p>
                        {selectedTrade.watch.brand} {selectedTrade.watch.model}{' '}
                        (Serial: {selectedTrade.watch.serialNumber})
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700">
                      Verdict
                    </label>
                    <div className="mt-1.5 flex gap-4">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="verdict"
                          value="PASS"
                          checked={verdict === 'PASS'}
                          onChange={() => setVerdict('PASS')}
                          className="text-brand-600 focus:ring-brand-500"
                        />
                        <span className="font-semibold text-green-700">
                          PASS (Authentic)
                        </span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="verdict"
                          value="FAIL"
                          checked={verdict === 'FAIL'}
                          onChange={() => setVerdict('FAIL')}
                          className="text-red-600 focus:ring-red-500"
                        />
                        <span className="font-semibold text-red-700">
                          FAIL (Counterfeit / Rejected)
                        </span>
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700">
                      Inspection Notes
                    </label>
                    <textarea
                      rows={3}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Enter detailed physical inspection observations..."
                      className="mt-1 w-full rounded-md border border-slate-300 p-2.5 focus:border-brand-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-medium text-slate-700">
                      Photo Hashes (Comma-separated)
                    </label>
                    <input
                      type="text"
                      value={photoHashes}
                      onChange={(e) => setPhotoHashes(e.target.value)}
                      placeholder="a3f0c9b1e5d8472a8b6f, c81e7d2a9b04f65c3e12"
                      className="mt-1 w-full rounded-md border border-slate-300 p-2.5 focus:border-brand-500 focus:outline-none font-mono text-xs"
                    />
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setSelectedTrade(null)}
                      className="rounded-md border border-slate-300 px-4 py-2 text-slate-700 hover:bg-slate-50"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={submitting}
                      className="rounded-md bg-brand-600 px-4 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-50"
                    >
                      {submitting ? 'Submitting...' : 'Submit Verdict'}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* All Trades History */}
          <section className="space-y-4">
            <h2 className="text-xl font-semibold text-slate-900">
              All Trade Inspections History
            </h2>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
              {otherTrades.map((trade) => (
                <div
                  key={trade.id}
                  className="flex items-center justify-between p-4 text-sm"
                >
                  <div>
                    <span className="font-mono text-xs text-slate-400">
                      {trade.id.slice(0, 8)}...
                    </span>
                    <h4 className="font-medium text-slate-900">
                      {trade.watch
                        ? `${trade.watch.brand} ${trade.watch.model}`
                        : 'Watch Inspection'}
                    </h4>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
                    {trade.state}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

export default function AuthenticatorPage() {
  return (
    <RequireAuth allowedRoles={['AUTHENTICATOR', 'ADMIN']}>
      <AuthenticatorDashboard />
    </RequireAuth>
  );
}
