import type { LedgerEntry } from '@/lib/api';

export const ENTRY_TYPE_LABELS: Record<string, string> = {
  AUTHENTICATED: 'Authenticated',
  RE_AUTHENTICATED: 'Re-authenticated',
  SERVICED: 'Serviced',
  TRANSFERRED: 'Ownership transferred',
};

export function shortHash(hash: string): string {
  return hash.length > 12 ? `${hash.slice(0, 12)}…` : hash;
}

export default function PassportTimeline({
  serial,
  verified,
  entries,
}: {
  serial: string;
  verified: boolean;
  entries: LedgerEntry[];
}) {
  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 p-4">
        <div className="flex items-center gap-2">
          <p className="font-mono text-sm text-slate-600">{serial}</p>
        </div>
        <span
          role="status"
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            verified
              ? 'bg-green-100 text-green-700'
              : 'bg-red-100 text-red-700'
          }`}
        >
          <svg
            width="12"
            height="12"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            {verified ? (
              <path d="M20 6 9 17l-5-5" />
            ) : (
              <path d="M18 6 6 18M6 6l12 12" />
            )}
          </svg>
          {verified ? 'Chain verified' : 'Chain integrity FAILED'}
        </span>
      </div>

      <ol className="divide-y divide-slate-100">
        {entries.map((entry, index) => (
          <li key={entry.id} className="flex flex-col gap-2 p-4 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-900">
                #{index + 1} · {ENTRY_TYPE_LABELS[entry.type] ?? entry.type}
              </span>
              <span className="text-xs text-slate-400">
                {new Date(entry.createdAt).toLocaleDateString()}
              </span>
            </div>

            {Object.keys(entry.payload).length > 0 && (
              <pre className="overflow-x-auto rounded bg-slate-50 p-2 text-xs text-slate-600">
                {JSON.stringify(entry.payload, null, 2)}
              </pre>
            )}

            <div className="flex flex-col gap-1 font-mono text-xs text-slate-400">
              <p className="truncate" title={`${entry.prevHash} → ${entry.thisHash}`}>
                prev: {shortHash(entry.prevHash)}
              </p>
              <p className="truncate" title={entry.thisHash}>
                this: {shortHash(entry.thisHash)}
              </p>
            </div>
          </li>
        ))}
      </ol>

      {entries.length === 0 && (
        <p className="p-4 text-sm text-slate-500">No ledger entries yet.</p>
      )}
    </div>
  );
}
