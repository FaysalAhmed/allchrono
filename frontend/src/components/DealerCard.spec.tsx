import { render, screen } from '@testing-library/react';
import DealerCard, { DealerInitials } from './DealerCard';
import type { DealerListItem } from '@/lib/api';

const baseDealer: DealerListItem = {
  id: 'dealer-1',
  firstName: 'Amara',
  lastName: 'Okafor',
  location: 'New York, NY',
  bio: 'Veteran luxury watch dealer.',
  kycStatus: 'VERIFIED',
  createdAt: '2026-01-01T00:00:00Z',
  watchCount: 5,
};

describe('DealerCard', () => {
  it('renders dealer name and watch count', () => {
    render(<DealerCard dealer={baseDealer} />);

    expect(
      screen.getByText(/Amara Okafor/i),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/5 listings/),
    ).toBeInTheDocument();
  });

  it('renders location when provided', () => {
    render(<DealerCard dealer={baseDealer} />);

    expect(screen.getByText('New York, NY')).toBeInTheDocument();
  });

  it('hides location when null', () => {
    const dealer = { ...baseDealer, location: null };
    render(<DealerCard dealer={dealer} />);

    expect(screen.queryByText('New York, NY')).not.toBeInTheDocument();
  });

  it('renders bio when provided', () => {
    render(<DealerCard dealer={baseDealer} />);

    expect(
      screen.getByText(/Veteran luxury watch dealer/),
    ).toBeInTheDocument();
  });

  it('renders kyc badge', () => {
    render(<DealerCard dealer={baseDealer} />);

    expect(screen.getByText('VERIFIED')).toBeInTheDocument();
  });

  it('links to dealer detail page', () => {
    render(<DealerCard dealer={baseDealer} />);

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/dealers/dealer-1');
  });

  it('renders single listing text for count of 1', () => {
    const dealer = { ...baseDealer, watchCount: 1 };
    render(<DealerCard dealer={dealer} />);

    expect(screen.getByText('1 listing')).toBeInTheDocument();
  });
});

describe('DealerInitials', () => {
  it('renders first letters of first and last name', () => {
    render(<DealerInitials firstName="Amara" lastName="Okafor" />);

    expect(screen.getByText('AO')).toBeInTheDocument();
  });
});
