import type { Metadata } from 'next';
import LoginForm from '@/components/LoginForm';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to AllChrono to buy authenticated luxury watches.',
};

export default function LoginPage({
  searchParams,
}: {
  searchParams: { next?: string };
}) {
  return (
    <div className="flex flex-col items-start gap-4">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Sign in</h1>
        <p className="mt-1 text-sm text-slate-600">
          Buyers sign in to fund escrow, release payments, and raise disputes.
        </p>
      </div>
      <LoginForm next={searchParams.next} />
    </div>
  );
}
