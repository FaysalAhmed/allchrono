import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRouter } from 'next/navigation';
import Header from './Header';
import { api, clearStoredToken } from '../lib/api';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

const baseUser = {
  id: 'user-1',
  email: 'user@allchrono.dev',
  firstName: 'Test',
  lastName: 'User',
  kycStatus: 'PENDING',
  createdAt: '2026-01-01T00:00:00.000Z',
};

const guestLinks = ['My Purchases', 'Seller Console', 'Authenticator Console'];

function seedUser(roles: string[]) {
  window.localStorage.setItem('allchrono.token', 'jwt-token');
  window.localStorage.setItem(
    'allchrono_user',
    JSON.stringify({ ...baseUser, roles }),
  );
}

function userFor(roles: string[]) {
  return { ...baseUser, roles };
}

describe('Header', () => {
  const push = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
    clearStoredToken();
    (useRouter as jest.Mock).mockReturnValue({ push });
  });

  it('shows the brand and Catalogue inline with a Menu button', () => {
    render(<Header />);

    expect(screen.getByRole('link', { name: 'AllChrono' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Catalogue' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Menu' })).toBeInTheDocument();
  });

  it('keeps console links out of the inline nav', () => {
    render(<Header />);

    expect(
      screen.queryByRole('link', { name: 'Seller Console' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Authenticator Console' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: 'Admin Console' }),
    ).not.toBeInTheDocument();
  });

  it('shows guest console links (no Admin) in the menu when signed out', async () => {
    const user = userEvent.setup();
    render(<Header />);

    await user.click(screen.getByRole('button', { name: 'Menu' }));

    const menu = screen.getByRole('menu');
    for (const label of guestLinks) {
      expect(
        within(menu).getByRole('menuitem', { name: label }),
      ).toBeInTheDocument();
    }
    expect(
      within(menu).queryByRole('menuitem', { name: 'Admin Console' }),
    ).not.toBeInTheDocument();
  });

  it('shows only role-appropriate links for a seller', async () => {
    seedUser(['SELLER']);
    jest.spyOn(api, 'getMe').mockResolvedValue(userFor(['SELLER']));
    const user = userEvent.setup();
    render(<Header />);

    await screen.findByText('Sign out');
    await user.click(screen.getByRole('button', { name: 'Menu' }));

    const menu = screen.getByRole('menu');
    expect(
      within(menu).getByRole('menuitem', { name: 'Seller Console' }),
    ).toBeInTheDocument();
    expect(
      within(menu).queryByRole('menuitem', { name: 'Authenticator Console' }),
    ).not.toBeInTheDocument();
    expect(
      within(menu).queryByRole('menuitem', { name: 'Admin Console' }),
    ).not.toBeInTheDocument();
  });

  it('shows the Admin Console link only for admins', async () => {
    seedUser(['ADMIN']);
    jest.spyOn(api, 'getMe').mockResolvedValue(userFor(['ADMIN']));
    const user = userEvent.setup();
    render(<Header />);

    await screen.findByText('Sign out');
    await user.click(screen.getByRole('button', { name: 'Menu' }));

    const menu = screen.getByRole('menu');
    expect(
      within(menu).getByRole('menuitem', { name: 'Seller Console' }),
    ).toBeInTheDocument();
    expect(
      within(menu).getByRole('menuitem', { name: 'Authenticator Console' }),
    ).toBeInTheDocument();
    expect(
      within(menu).getByRole('menuitem', { name: 'Admin Console' }),
    ).toBeInTheDocument();
  });

  it('shows only My Purchases for a signed-in buyer', async () => {
    seedUser(['BUYER']);
    jest.spyOn(api, 'getMe').mockResolvedValue(userFor(['BUYER']));
    const user = userEvent.setup();
    render(<Header />);

    await screen.findByText('Sign out');
    await user.click(screen.getByRole('button', { name: 'Menu' }));

    const menu = screen.getByRole('menu');
    expect(
      within(menu).getByRole('menuitem', { name: 'My Purchases' }),
    ).toBeInTheDocument();
    expect(
      within(menu).queryByRole('menuitem', { name: 'Seller Console' }),
    ).not.toBeInTheDocument();
    expect(
      within(menu).queryByRole('menuitem', { name: 'Authenticator Console' }),
    ).not.toBeInTheDocument();
    expect(
      within(menu).queryByRole('menuitem', { name: 'Admin Console' }),
    ).not.toBeInTheDocument();
  });

  it('opens and closes on button click, reflecting aria-expanded', async () => {
    const user = userEvent.setup();
    render(<Header />);

    const button = screen.getByRole('button', { name: 'Menu' });
    expect(button).toHaveAttribute('aria-expanded', 'false');

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.click(button);
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes the dropdown on Escape', async () => {
    const user = userEvent.setup();
    render(<Header />);

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes the dropdown on an outside click', async () => {
    const user = userEvent.setup();
    render(<Header />);

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Catalogue' }));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes the dropdown after selecting a menu item', async () => {
    const user = userEvent.setup();
    render(<Header />);

    await user.click(screen.getByRole('button', { name: 'Menu' }));
    await user.click(
      screen.getByRole('menuitem', { name: 'My Purchases' }),
    );

    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });
});
