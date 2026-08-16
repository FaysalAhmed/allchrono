import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import BuyButton from './BuyButton';
import { api, ApiError } from '@/lib/api';

jest.mock('next/navigation', () => ({
  useRouter: jest.fn(),
}));

describe('BuyButton', () => {
  const push = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    (jest.requireMock('next/navigation').useRouter as jest.Mock).mockReturnValue(
      { push },
    );
  });

  it('renders a custom label', () => {
    render(<BuyButton watchId="watch-1" label="Buy Now with Escrow Security" />);

    expect(
      screen.getByRole('button', {
        name: 'Buy Now with Escrow Security',
      }),
    ).toBeInTheDocument();
  });

  it('defaults to the standard buy label', () => {
    render(<BuyButton watchId="watch-1" />);

    expect(screen.getByRole('button', { name: 'Buy now' })).toBeInTheDocument();
  });

  it('redirects to login when unauthenticated', async () => {
    jest
      .spyOn(api, 'createTrade')
      .mockRejectedValue(new ApiError(401, 'Unauthorized'));
    const user = userEvent.setup();

    render(<BuyButton watchId="watch-1" label="Buy Now with Escrow Security" />);

    await user.click(
      screen.getByRole('button', { name: 'Buy Now with Escrow Security' }),
    );

    expect(push).toHaveBeenCalledWith(
      '/login?next=%2Fwatches%2Fwatch-1',
    );
  });
});
