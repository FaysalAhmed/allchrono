'use client';

import { useEffect, useState } from 'react';

function formatRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  if (days === 0) parts.push(`${minutes}m ${seconds}s`);
  return parts.join(' ');
}

export default function DisputeCountdown({
  deadline,
}: {
  deadline: string;
}) {
  const [remaining, setRemaining] = useState(() =>
    new Date(deadline).getTime() - Date.now(),
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining(new Date(deadline).getTime() - Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, [deadline]);

  const expired = remaining <= 0;

  return (
    <p
      className={`text-sm font-medium ${
        expired ? 'text-slate-500' : 'text-amber-700'
      }`}
    >
      {expired
        ? 'Dispute window has closed'
        : `Dispute window closes in ${formatRemaining(remaining)}`}
    </p>
  );
}
