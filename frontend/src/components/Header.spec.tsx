import { render, screen } from '@testing-library/react';
import Header from './Header';
import { getAuthUser } from '../lib/api';

jest.mock('../lib/api', () => ({
  getAuthUser: jest.fn(),
  getAuthToken: jest.fn(() => null),
  onAuthChange: jest.fn(() => () => {}),
  clearAuthToken: jest.fn(),
}));

jest.mock('next/navigation', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useSearchParams: () => ({ get: jest.fn(() => null) }),
}));

describe('Header Component', () => {
  it('does not render Menu dropdown when no user is signed in', () => {
    (getAuthUser as jest.Mock).mockReturnValue(null);

    render(<Header />);

    expect(screen.getByText('Catalogue')).toBeInTheDocument();
    expect(screen.queryByText('Menu')).not.toBeInTheDocument();
  });

  it('renders Menu dropdown when a user is signed in', () => {
    (getAuthUser as jest.Mock).mockReturnValue({
      id: 'usr_1',
      name: 'Theo Moreau',
      email: 'theo@example.com',
      roles: ['SELLER', 'ADMIN'],
    });

    render(<Header />);

    expect(screen.getByText('Catalogue')).toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();
  });
});
