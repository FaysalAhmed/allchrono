import { render, screen } from '@testing-library/react';
import DealerCard from './DealerCard';

describe('DealerCard', () => {
  const baseSeller = {
    id: 'seller-1',
    firstName: 'Amara',
    lastName: 'Okafor',
  };

  it('shows the seller name and verified badge', () => {
    render(
      <DealerCard
        seller={{ ...baseSeller, location: 'Geneva, Switzerland', kycStatus: 'VERIFIED' }}
      />,
    );

    expect(screen.getByText('Amara Okafor')).toBeInTheDocument();
    expect(screen.getByText('Geneva, Switzerland')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Verified dealer');
  });

  it('shows a plain dealer label when not verified', () => {
    render(
      <DealerCard
        seller={{ ...baseSeller, kycStatus: 'PENDING' }}
      />,
    );

    expect(screen.getByRole('status')).toHaveTextContent('Dealer');
  });

  it('shows the shipping SLA and escrow protection', () => {
    render(<DealerCard seller={{ ...baseSeller, kycStatus: 'VERIFIED' }} />);

    expect(screen.getByText('Shipping SLA')).toBeInTheDocument();
    expect(screen.getByText('Ships within 48h')).toBeInTheDocument();
    expect(screen.getByText('Escrow secured')).toBeInTheDocument();
  });
});
