'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { api, AuthUser, setAuthToken, setAuthUser } from '@/lib/api';

const DEMO_ACCOUNTS: Array<{ label: string; email: string }> = [
  { label: 'Seller', email: 'seller@allchrono.dev' },
  { label: 'Buyer', email: 'buyer@allchrono.dev' },
  { label: 'Authenticator', email: 'authenticator@allchrono.dev' },
  { label: 'Admin', email: 'admin@allchrono.dev' },
];

const DEMO_PASSWORD = 'password123';

export default function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const finishLogin = (res: { token: string; user: AuthUser }) => {
    setAuthToken(res.token);
    setAuthUser(res.user);
    const roles = Array.isArray(res.user.roles) ? res.user.roles : [];
    const destination = roles.includes('ADMIN')
      ? '/admin'
      : roles.includes('SELLER')
        ? '/seller'
        : '/';
    router.push(next ?? destination);
    router.refresh();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(email.trim(), password);
      finishLogin(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  const demoLogin = async (demoEmail: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.login(demoEmail, DEMO_PASSWORD);
      finishLogin(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-slate-900">Sign in to AllChrono</h1>
        <p className="mt-1 text-sm text-slate-500">
          Demo users are seeded with password{' '}
          <code className="rounded bg-slate-100 px-1 font-mono text-xs">
            {DEMO_PASSWORD}
          </code>
        </p>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label
              htmlFor="email"
              className="block text-xs font-medium text-slate-700"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="username"
              required
              placeholder="seller@allchrono.dev"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-medium text-slate-700"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              placeholder="password123"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-md bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-50"
          >
            {loading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-4">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
          Quick demo login
        </p>
        <div className="flex flex-wrap gap-2">
          {DEMO_ACCOUNTS.map((account) => (
            <button
              key={account.email}
              type="button"
              disabled={loading}
              onClick={() => demoLogin(account.email)}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-brand-500 disabled:opacity-50"
            >
              {account.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-center text-xs text-slate-400">
        <Link href="/" className="hover:text-brand-600">
          &larr; Back to catalogue
        </Link>
      </p>
    </div>
  );
}
