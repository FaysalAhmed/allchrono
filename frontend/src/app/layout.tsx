import type { Metadata } from 'next';
import './globals.css';
import Header from '@/components/Header';
import { Providers } from '@/providers';

export const metadata: Metadata = {
  title: {
    default: 'AllChrono | Verified Luxury Watch Marketplace',
    template: '%s | AllChrono',
  },
  description:
    'Buy and sell authenticated luxury watches with escrow-backed trades and an immutable service passport.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Providers>
          <Header />
          <main className="mx-auto max-w-6xl px-4 py-8">{children}</main>
        </Providers>
      </body>
    </html>
  );
}
