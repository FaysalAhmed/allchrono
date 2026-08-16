import { render, screen } from '@testing-library/react';
import PriceBreakdown, {
  commissionFor,
  netFor,
} from './PriceBreakdown';

describe('PriceBreakdown', () => {
  it('breaks down the 7% commission and seller net', () => {
    render(<PriceBreakdown gross={12500} />);

    expect(screen.getByText('Asking price')).toBeInTheDocument();
    expect(screen.getByText('$12,500')).toBeInTheDocument();
    expect(
      screen.getByText('AllChrono escrow commission (7%)'),
    ).toBeInTheDocument();
    expect(screen.getByText('−$875')).toBeInTheDocument();
    expect(screen.getByText('Seller receives')).toBeInTheDocument();
    expect(screen.getByText('$11,625')).toBeInTheDocument();
  });

  it('rounds commission and net to cents', () => {
    expect(commissionFor(8200)).toBe(574);
    expect(netFor(8200)).toBe(7626);
    expect(commissionFor(34000)).toBe(2380);
    expect(netFor(34000)).toBe(31620);
  });
});
