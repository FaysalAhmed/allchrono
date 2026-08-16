import { render, waitFor } from '@testing-library/react';
import { PAGE_CONTAINER_CLASS } from '@/lib/layout';
import SellerPage from './seller/page';
import AuthenticatorPage from './authenticator/page';
import AdminPage from './admin/page';
import PurchasesPage from './purchases/page';
import CheckoutPage from './checkout/[tradeId]/page';
import CreateListingPage from './seller/list/new/page';
import SellerTradeDetailPage from './seller/trades/[id]/page';
import AdminTradeDetailPage from './admin/trades/[id]/page';

const mockRouter = { push: jest.fn(), replace: jest.fn() };

jest.mock('next/navigation', () => ({
  useRouter: () => mockRouter,
  useSearchParams: () => new URLSearchParams(),
}));

jest.mock('../lib/api', () => {
  const actual = jest.requireActual('../lib/api');
  const pending = () => new Promise<never>(() => {});
  return {
    ...actual,
    getAuthToken: () => 'test-token',
    getAuthUser: () => ({
      id: 'user-1',
      firstName: 'Jane',
      lastName: 'Doe',
      roles: ['SELLER', 'BUYER', 'AUTHENTICATOR', 'ADMIN'],
    }),
    onAuthChange: () => () => {},
    setAuthToken: jest.fn(),
    setAuthUser: jest.fn(),
    clearStoredToken: jest.fn(),
    api: {
      ...actual.api,
      listTrades: pending,
      getTrade: pending,
      getPassportBySerial: pending,
      listWatches: pending,
      createWatch: pending,
    },
  };
});

async function expectUniformContainer() {
  await waitFor(() => {
    const element = document.querySelector(
      `[class*="${PAGE_CONTAINER_CLASS}"]`,
    );
    expect(element).not.toBeNull();
  });
}

describe('authenticated private pages layout uniformity', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('applies the uniform container to the Seller Console page', async () => {
    render(<SellerPage />);
    await expectUniformContainer();
  });

  it('applies the uniform container to the Authenticator Portal page', async () => {
    render(<AuthenticatorPage />);
    await expectUniformContainer();
  });

  it('applies the uniform container to the Admin Console page', async () => {
    render(<AdminPage />);
    await expectUniformContainer();
  });

  it('applies the uniform container to the My Purchases page', async () => {
    render(<PurchasesPage />);
    await expectUniformContainer();
  });

  it('applies the uniform container to the Escrow Checkout page', async () => {
    render(<CheckoutPage params={{ tradeId: 'trade-1' }} />);
    await expectUniformContainer();
  });

  it('applies the uniform container to the New Watch Listing form', async () => {
    render(<CreateListingPage />);
    await expectUniformContainer();
  });

  it('applies the uniform container to the Seller Trade Detail page', async () => {
    render(<SellerTradeDetailPage params={{ id: 'trade-1' }} />);
    await expectUniformContainer();
  });

  it('applies the uniform container to the Admin Trade Detail page', async () => {
    render(<AdminTradeDetailPage params={{ id: 'trade-1' }} />);
    await expectUniformContainer();
  });

  it('exposes the exact uniform container class from lib/layout', () => {
    expect(PAGE_CONTAINER_CLASS).toBe(
      'py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8',
    );
  });
});
