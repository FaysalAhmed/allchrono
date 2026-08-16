import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AdminDashboard } from './AdminDashboard';
import { api } from '@/lib/api';
import type { Trade } from '@/lib/api';
import { renderWithProviders, seedAuth } from '@/test-utils';

function makeTrade(overrides: Partial<Trade> = {}): Trade {
  return {
    id: 'trade-1',
    state: 'DELIVERED',
    watch: {
      id: 'watch-1',
      referenceNumber: 'REF-2091',
      brand: 'Omega',
      model: 'Speedmaster',
      serialNumber: 'SN-2091',
      condition: 'EXCELLENT',
      photos: [],
    },
    seller: { id: 'seller-1', firstName: 'Jane', lastName: 'Doe' },
    buyer: { id: 'buyer-1', firstName: 'John', lastName: 'Smith' },
    grossPrice: 12500,
    commission: 875,
    netPayout: 11625,
    buyerFundedAmount: 12500,
    trackingNumber: 'TRK-1',
    disputeReason: null,
    shippedAt: '2026-01-02T00:00:00.000Z',
    deliveredAt: '2026-01-05T00:00:00.000Z',
    releasedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-05T00:00:00.000Z',
    authReport: null,
    projection: 'ADMIN',
    disputeDeadline: '2026-01-19T00:00:00.000Z',
    ...overrides,
  };
}

describe('AdminDashboard', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    seedAuth();
    jest.spyOn(api, 'listTrades').mockResolvedValue([makeTrade()]);
  });

  it('renders every trade with admin financials', async () => {
    renderWithProviders(<AdminDashboard />);

    await screen.findByText('Omega Speedmaster');
    expect(screen.getByText('$12,500 gross')).toBeInTheDocument();
    expect(screen.getByText('$11,625 net')).toBeInTheDocument();
  });

  it('marks a shipped trade as delivered', async () => {
    jest
      .spyOn(api, 'listTrades')
      .mockResolvedValue([makeTrade({ state: 'SHIPPED' })]);
    jest
      .spyOn(api, 'markDelivered')
      .mockResolvedValue(makeTrade({ state: 'DELIVERED' }));
    const user = userEvent.setup();

    renderWithProviders(<AdminDashboard />);

    await screen.findByText('Mark delivered');
    await user.click(screen.getByRole('button', { name: 'Mark delivered' }));

    await waitFor(() =>
      expect(api.markDelivered).toHaveBeenCalledWith('trade-1'),
    );
  });

  it('records an authentication verdict', async () => {
    jest
      .spyOn(api, 'listTrades')
      .mockResolvedValue([makeTrade({ state: 'PENDING_AUTH' })]);
    jest
      .spyOn(api, 'recordAuthVerdict')
      .mockResolvedValue(makeTrade({ state: 'AUTH_PASSED' }));
    const user = userEvent.setup();

    renderWithProviders(<AdminDashboard />);

    await user.click(
      await screen.findByRole('button', { name: 'Record verdict' }),
    );
    await user.selectOptions(screen.getByRole('combobox'), 'FAIL');
    await user.type(
      screen.getByPlaceholderText('Notes (optional)'),
      'case aftermarket',
    );
    await user.click(
      screen.getByRole('button', { name: 'Submit verdict' }),
    );

    await waitFor(() =>
      expect(api.recordAuthVerdict).toHaveBeenCalledWith('trade-1', {
        verdict: 'FAIL',
        notes: 'case aftermarket',
      }),
    );
  });

  it('releases a delivered trade to the seller', async () => {
    jest
      .spyOn(api, 'release')
      .mockResolvedValue(makeTrade({ state: 'RELEASED' }));
    const user = userEvent.setup();

    renderWithProviders(<AdminDashboard />);

    await screen.findByText('Release to seller');
    await user.click(
      screen.getByRole('button', { name: 'Release to seller' }),
    );

    await waitFor(() => expect(api.release).toHaveBeenCalledWith('trade-1'));
  });

  it('refunds post-delivery from a disputed trade after confirmation', async () => {
    jest
      .spyOn(api, 'listTrades')
      .mockResolvedValue([
        makeTrade({ state: 'DISPUTED', disputeReason: 'not authentic' }),
      ]);
    jest
      .spyOn(api, 'refundPostDelivery')
      .mockResolvedValue(makeTrade({ state: 'REFUNDED_POST_DELIVERY' }));
    jest.spyOn(window, 'confirm').mockReturnValue(true);
    const user = userEvent.setup();

    renderWithProviders(<AdminDashboard />);

    await user.click(
      await screen.findByRole('button', { name: 'Refund post-delivery' }),
    );

    await waitFor(() =>
      expect(api.refundPostDelivery).toHaveBeenCalledWith('trade-1'),
    );
  });
});
