import type { Metadata } from 'next';
import './globals.css';
import Header from '@/components/Header';
import Footer from '@/components/Footer';

export const metadata: Metadata = {
  title: {
    default: 'AllChrono | Chrono24 Luxury Watch Marketplace & Escrow Protocol',
    template: '%s | AllChrono',
  },
  description:
    'Buy and sell authenticated luxury watches with escrow-backed trades, 7% commission structure, and an append-only SHA-256 service passport.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 flex flex-col antialiased text-slate-900 selection:bg-emerald-700 selection:text-white">
        <Header />
        <main className="flex-grow">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
