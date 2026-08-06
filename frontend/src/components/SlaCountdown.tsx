'use client';

import { useEffect, useState } from 'react';

function formatDuration(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${days}d ${hours}h ${minutes}m ${seconds}s`;
}

export function SlaCountdown({ deadline }: { deadline: string }) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const diff = new Date(deadline).getTime() - now;
  const overdue = diff < 0;

  return (
    <span
      className={
        overdue
          ? 'font-semibold text-red-600'
          : 'font-medium text-amber-600'
      }
      title={`Shipment SLA deadline: ${new Date(deadline).toLocaleString()}`}
    >
      {overdue ? 'Overdue by ' : 'Due in '}
      {formatDuration(Math.abs(diff))}
    </span>
  );
}
