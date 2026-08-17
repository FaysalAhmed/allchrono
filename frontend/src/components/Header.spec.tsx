import { render, screen, fireEvent } from '@testing-library/react';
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

  it('renders My Purchases in Menu dropdown for user with BUYER role', () => {
    (getAuthUser as jest.Mock).mockReturnValue({
      id: 'usr_1',
      name: 'Theo Moreau',
      email: 'theo@example.com',
      roles: ['BUYER'],
    });

    render(<Header />);

    expect(screen.getByText('Catalogue')).toBeInTheDocument();
    expect(screen.getByText('Menu')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Menu'));

    expect(screen.getByText('My Purchases')).toBeInTheDocument();
    expect(screen.queryByText('Seller Console')).not.toBeInTheDocument();
  });

  it('does not render My Purchases in Menu dropdown for user with pure SELLER role', () => {
    (getAuthUser as jest.Mock).mockReturnValue({
      id: 'usr_2',
      name: 'Seller User',
      email: 'seller@example.com',
      roles: ['SELLER'],
    });

    render(<Header />);

    expect(screen.getByText('Menu')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Menu'));

    expect(screen.getByText('Seller Console')).toBeInTheDocument();
    expect(screen.queryByText('My Purchases')).not.toBeInTheDocument();
  });
});
