import type { Metadata } from 'next';
import { RequireAuth } from '@/components/RequireAuth';

export const metadata: Metadata = {
  title: 'My Orders',
  description: 'Track your purchases and escrow-backed trades on AllChrono.',
};

export default function OrdersLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return <RequireAuth>{children}</RequireAuth>;
}
