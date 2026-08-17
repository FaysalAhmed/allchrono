import type { Metadata } from 'next';
import { RequireAuth } from '@/components/RequireAuth';

export const metadata: Metadata = {
  title: 'Seller Console',
  description: 'Manage your watch listings and trades on AllChrono.',
};

export default function SellerLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <RequireAuth allowedRoles={['SELLER', 'ADMIN']}>{children}</RequireAuth>
  );
}
