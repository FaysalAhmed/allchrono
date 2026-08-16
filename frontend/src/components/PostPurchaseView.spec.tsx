import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import PostPurchaseView from './PostPurchaseView';
import { api } from '@/lib/api';
import type { Trade } from '@/lib/api';
import { renderWithProviders } from '@/test-utils';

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
    trackingNumber: 'TRK-1',
    disputeReason: null,
    shippedAt: '2026-01-02T00:00:00.000Z',
    deliveredAt: '2026-01-05T00:00:00.000Z',
    releasedAt: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-05T00:00:00.000Z',
    authReport: null,
    projection: 'BUYER',
    buyerFundedAmount: 12500,
    disputeDeadline: '2026-01-19T00:00:00.000Z',
    ...overrides,
  };
}

describe('PostPurchaseView', () => {
  const onUpdated = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('shows a live dispute-window countdown when delivered', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-01-10T12:00:00.000Z'));
    try {
      renderWithProviders(
        <PostPurchaseView trade={makeTrade()} onUpdated={onUpdated} />,
      );
      expect(screen.getByText(/Dispute window closes in/)).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it('marks the window closed after the deadline', () => {
    jest.useFakeTimers();
    jest.setSystemTime(new Date('2026-02-01T00:00:00.000Z'));
    try {
      renderWithProviders(
        <PostPurchaseView trade={makeTrade()} onUpdated={onUpdated} />,
      );
      expect(
        screen.getByText('Dispute window has closed'),
      ).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });

  it('releases the trade to the seller', async () => {
    jest.spyOn(api, 'release').mockResolvedValue(
      makeTrade({ state: 'RELEASED', releasedAt: '2026-01-10T00:00:00.000Z' }),
    );
    const user = userEvent.setup();

    renderWithProviders(
      <PostPurchaseView trade={makeTrade()} onUpdated={onUpdated} />,
    );

    await user.click(screen.getByRole('button', { name: 'Release to seller' }));

    await waitFor(() => expect(api.release).toHaveBeenCalledWith('trade-1'));
    expect(onUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'RELEASED' }),
    );
  });

  it('raises a dispute with a reason', async () => {
    jest.spyOn(api, 'dispute').mockResolvedValue(
      makeTrade({ state: 'DISPUTED', disputeReason: 'not as described' }),
    );
    const user = userEvent.setup();

    renderWithProviders(
      <PostPurchaseView trade={makeTrade()} onUpdated={onUpdated} />,
    );

    await user.type(
      screen.getByLabelText('Dispute reason'),
      'not as described',
    );
    await user.click(screen.getByRole('button', { name: 'Raise dispute' }));

    await waitFor(() =>
      expect(api.dispute).toHaveBeenCalledWith('trade-1', 'not as described'),
    );
    expect(onUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'DISPUTED' }),
    );
  });

  it('requires a reason before raising a dispute', async () => {
    jest.spyOn(api, 'dispute');
    const user = userEvent.setup();

    renderWithProviders(
      <PostPurchaseView trade={makeTrade()} onUpdated={onUpdated} />,
    );

    await user.click(screen.getByRole('button', { name: 'Raise dispute' }));

    expect(
      screen.getByRole('alert'),
    ).toHaveTextContent('Enter a reason for the dispute.');
    expect(api.dispute).not.toHaveBeenCalled();
  });

  it('hides post-purchase actions for a released trade', () => {
    renderWithProviders(
      <PostPurchaseView
        trade={makeTrade({ state: 'RELEASED' })}
        onUpdated={onUpdated}
      />,
    );
    expect(
      screen.queryByRole('button', { name: 'Release to seller' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Raise dispute' }),
    ).not.toBeInTheDocument();
  });

  it('refunds the escrow before shipment from ESCROW_FUNDED', async () => {
    jest.spyOn(api, 'refundPreShip').mockResolvedValue(
      makeTrade({ state: 'REFUNDED_PRE_SHIP' }),
    );
    const user = userEvent.setup();

    renderWithProviders(
      <PostPurchaseView
        trade={makeTrade({
          state: 'ESCROW_FUNDED',
          trackingNumber: null,
          shippedAt: null,
          deliveredAt: null,
        })}
        onUpdated={onUpdated}
      />,
    );

    await user.click(
      screen.getByRole('button', { name: 'Request refund before shipment' }),
    );
    await user.click(screen.getByRole('button', { name: 'Confirm refund' }));

    await waitFor(() =>
      expect(api.refundPreShip).toHaveBeenCalledWith('trade-1'),
    );
    expect(onUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'REFUNDED_PRE_SHIP' }),
    );
  });

  it('does not offer release while escrow is funded or shipped', () => {
    renderWithProviders(
      <PostPurchaseView
        trade={makeTrade({
          state: 'ESCROW_FUNDED',
          trackingNumber: null,
          shippedAt: null,
          deliveredAt: null,
        })}
        onUpdated={onUpdated}
      />,
    );
    expect(
      screen.queryByRole('button', { name: 'Release to seller' }),
    ).not.toBeInTheDocument();
  });

  it('shows tracking and no release while in transit', () => {
    renderWithProviders(
      <PostPurchaseView
        trade={makeTrade({
          state: 'SHIPPED',
          trackingNumber: 'TRK-1',
          shippedAt: '2026-01-02T00:00:00.000Z',
          deliveredAt: null,
        })}
        onUpdated={onUpdated}
      />,
    );

    expect(screen.getByText('TRK-1')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Release to seller' }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Raise dispute' }),
    ).not.toBeInTheDocument();
  });

  it('lets the buyer release a disputed trade', async () => {
    jest.spyOn(api, 'release').mockResolvedValue(
      makeTrade({ state: 'RELEASED' }),
    );
    const user = userEvent.setup();

    renderWithProviders(
      <PostPurchaseView
        trade={makeTrade({
          state: 'DISPUTED',
          disputeReason: 'not as described',
        })}
        onUpdated={onUpdated}
      />,
    );

    expect(screen.getByText('not as described')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Release to seller' }));

    await waitFor(() => expect(api.release).toHaveBeenCalledWith('trade-1'));
    expect(onUpdated).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'RELEASED' }),
    );
  });
});
