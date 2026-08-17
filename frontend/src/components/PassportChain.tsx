'use client';

import type { LedgerEntry } from '@/lib/api';

export const ENTRY_TYPE_LABELS: Record<string, string> = {
  AUTHENTICATED: 'Authenticated',
  RE_AUTHENTICATED: 'Re-authenticated',
  SERVICED: 'Serviced',
  TRANSFERRED: 'Ownership transferred',
};

export default function PassportChain({
  serial,
  verified,
  entries,
}: {
  serial: string;
  verified: boolean;
  entries: LedgerEntry[];
}) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="flex items-center justify-between border-b border-slate-200 p-4">
        <p className="font-mono text-sm text-slate-600">{serial}</p>
        <span
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            verified ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}
        >
          {verified ? 'Chain verified' : 'Chain integrity FAILED'}
        </span>
      </div>
      <ol className="divide-y divide-slate-100">
        {entries.map((entry, index) => (
          <li key={entry.id} className="flex flex-col gap-1 p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-medium text-slate-900">
                {ENTRY_TYPE_LABELS[entry.type] ?? entry.type}
              </span>
              <span className="text-xs text-slate-400">
                #{index + 1} · {new Date(entry.createdAt).toLocaleDateString()}
              </span>
            </div>
            {Object.keys(entry.payload).length > 0 && (
              <pre className="overflow-x-auto rounded bg-slate-50 p-2 text-xs text-slate-600">
                {JSON.stringify(entry.payload, null, 2)}
              </pre>
            )}
            <p className="truncate font-mono text-xs text-slate-400">
              thisHash: {entry.thisHash}
            </p>
          </li>
        ))}
      </ol>
      {entries.length === 0 && (
        <p className="p-4 text-sm text-slate-500">No ledger entries yet.</p>
      )}
    </div>
  );
}
