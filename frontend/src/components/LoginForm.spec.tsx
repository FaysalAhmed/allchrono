import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/navigation';
import LoginForm from './LoginForm';
import { api, ApiError } from '@/lib/api';
import { useAuthStore } from '@/store/auth-store';
import { renderWithProviders } from '@/test-utils';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

describe('LoginForm', () => {
  const push = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    useAuthStore.setState({ token: null, user: null });
    (useRouter as jest.Mock).mockReturnValue({ push });
    jest.spyOn(api, 'login').mockResolvedValue({
      token: 'jwt-token',
      user: {
        id: 'buyer-1',
        email: 'buyer@allchrono.dev',
        firstName: 'Buyer',
        lastName: 'One',
        roles: ['BUYER'],
        kycStatus: 'PENDING',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });
  });

  it('logs in, stores the token, and redirects to the next page', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm next="/checkout/trade-1" />);

    await user.type(screen.getByLabelText('Email'), 'buyer@allchrono.dev');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(api.login).toHaveBeenCalledWith(
        'buyer@allchrono.dev',
        'password123',
      );
    });
    expect(useAuthStore.getState().token).toBe('jwt-token');
    expect(push).toHaveBeenCalledWith('/checkout/trade-1');
  });

  it('redirects to the catalogue when no next page is given', async () => {
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);

    await user.type(screen.getByLabelText('Email'), 'buyer@allchrono.dev');
    await user.type(screen.getByLabelText('Password'), 'password123');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => expect(push).toHaveBeenCalledWith('/'));
  });

  it('shows the server message on failed login', async () => {
    (api.login as jest.Mock).mockRejectedValue(
      new ApiError(401, 'Invalid email or password'),
    );
    const user = userEvent.setup();
    renderWithProviders(<LoginForm />);

    await user.type(screen.getByLabelText('Email'), 'buyer@allchrono.dev');
    await user.type(screen.getByLabelText('Password'), 'wrongpass');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Invalid email or password',
      );
    });
    expect(push).not.toHaveBeenCalled();
  });
});
