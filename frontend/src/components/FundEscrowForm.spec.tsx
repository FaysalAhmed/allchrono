import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import FundEscrowForm from './FundEscrowForm';
import { api, ApiError, Trade } from '@/lib/api';
import { renderWithProviders } from '@/test-utils';

describe('FundEscrowForm', () => {
  const onFunded = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    window.localStorage.clear();
  });

  function mockFundEscrow(state = 'ESCROW_FUNDED') {
    jest.spyOn(api, 'fundEscrow').mockResolvedValue({
      id: 'trade-1',
      state,
    } as Trade);
  }

  function lastKeyUsed(): string {
    const calls = (api.fundEscrow as jest.Mock).mock.calls;
    return calls[calls.length - 1][2] as string;
  }

  it('funds escrow and reuses a stored idempotency key', async () => {
    window.localStorage.setItem('allchrono.idempotency.trade-1', 'saved-key');
    mockFundEscrow();
    const user = userEvent.setup();

    renderWithProviders(
      <FundEscrowForm
        tradeId="trade-1"
        suggestedAmount={12500}
        onFunded={onFunded}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Fund escrow' }));

    await waitFor(() => {
      expect(api.fundEscrow).toHaveBeenCalledWith('trade-1', 12500, 'saved-key');
    });
    expect(onFunded).toHaveBeenCalled();
  });

  it('generates and stores a fresh key on first funding attempt', async () => {
    mockFundEscrow();
    const user = userEvent.setup();

    renderWithProviders(
      <FundEscrowForm
        tradeId="trade-1"
        suggestedAmount={12500}
        onFunded={onFunded}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Fund escrow' }));

    await waitFor(() => {
      expect(api.fundEscrow).toHaveBeenCalledTimes(1);
    });
    const key = lastKeyUsed();
    expect(key.length).toBeGreaterThan(0);
    expect(window.localStorage.getItem('allchrono.idempotency.trade-1')).toBe(
      key,
    );
    expect(onFunded).toHaveBeenCalled();
  });

  it('rotates the key and retries when the server rejects a conflict', async () => {
    window.localStorage.setItem('allchrono.idempotency.trade-1', 'stale-key');
    jest
      .spyOn(api, 'fundEscrow')
      .mockRejectedValueOnce(new ApiError(409, 'Idempotency conflict'))
      .mockResolvedValueOnce({
        id: 'trade-1',
        state: 'ESCROW_FUNDED',
      } as Trade);
    const user = userEvent.setup();

    renderWithProviders(
      <FundEscrowForm
        tradeId="trade-1"
        suggestedAmount={12500}
        onFunded={onFunded}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Fund escrow' }));

    await waitFor(() => {
      expect(api.fundEscrow).toHaveBeenCalledTimes(2);
    });
    expect(api.fundEscrow).toHaveBeenNthCalledWith(
      1,
      'trade-1',
      12500,
      'stale-key',
    );
    const freshKey = lastKeyUsed();
    expect(freshKey).not.toBe('stale-key');
    expect(window.localStorage.getItem('allchrono.idempotency.trade-1')).toBe(
      freshKey,
    );
    expect(onFunded).toHaveBeenCalled();
  });

  it('surfaces non-conflict errors without retrying', async () => {
    jest
      .spyOn(api, 'fundEscrow')
      .mockRejectedValue(new ApiError(400, 'Invalid amount'));
    const user = userEvent.setup();

    renderWithProviders(
      <FundEscrowForm
        tradeId="trade-1"
        suggestedAmount={12500}
        onFunded={onFunded}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Fund escrow' }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Invalid amount');
    });
    expect(api.fundEscrow).toHaveBeenCalledTimes(1);
    expect(onFunded).not.toHaveBeenCalled();
  });
});
