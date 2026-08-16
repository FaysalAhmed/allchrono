import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useAuthStore } from '@/store/auth-store';
import type { AuthUser } from '@/lib/api';

export const TEST_USER: AuthUser = {
  id: 'admin-1',
  email: 'admin@allchrono.dev',
  firstName: 'Admin',
  lastName: 'One',
  roles: ['ADMIN'],
  kycStatus: 'VERIFIED',
  createdAt: '2026-01-01T00:00:00.000Z',
};

export function createTestQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
}

export function seedAuth({
  token = 'test-token',
  user = TEST_USER,
}: {
  token?: string | null;
  user?: AuthUser | null;
} = {}) {
  useAuthStore.setState({ token, user });
}

export function renderWithProviders(
  ui: React.ReactElement,
  queryClient: QueryClient = createTestQueryClient(),
) {
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  );
}
