'use client';

import { Suspense } from 'react';
import { SellerDashboard } from './SellerDashboard';

export default function SellerDashboardPage() {
  return (
    <Suspense fallback={null}>
      <SellerDashboard />
    </Suspense>
  );
}
