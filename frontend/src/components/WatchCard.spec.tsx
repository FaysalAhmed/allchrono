import { render, screen } from '@testing-library/react';
import WatchCard from './WatchCard';
import type { Watch } from '@/lib/api';

const watch: Watch = {
  id: 'watch-1',
  referenceNumber: 'REF-001',
  brand: 'Rolex',
  model: 'Submariner',
  askingPrice: 12500,
  condition: 'EXCELLENT',
  photos: ['https://example.com/1.jpg'],
  serialNumber: 'SN-001',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  seller: { id: 'seller-1', firstName: 'Jane', lastName: 'Doe' },
  passport: { id: 'passport-1', serialNumber: 'SN-001' },
  status: 'AVAILABLE',
  available: true,
};

describe('WatchCard', () => {
  it('renders brand, model, reference, price, and availability', () => {
    render(<WatchCard watch={watch} />);

    expect(screen.getByText('Rolex')).toBeInTheDocument();
    expect(screen.getByText('Submariner')).toBeInTheDocument();
    expect(
      screen.getByText(/Ref REF-001 · EXCELLENT/),
    ).toBeInTheDocument();
    expect(screen.getByText('$12,500')).toBeInTheDocument();
    expect(screen.getByText('Available')).toBeInTheDocument();
  });

  it('links to the watch detail page', () => {
    render(<WatchCard watch={watch} />);

    expect(screen.getByRole('link')).toHaveAttribute('href', '/watches/watch-1');
  });

  it('renders the luxury placeholder when the watch has no photos', () => {
    render(<WatchCard watch={{ ...watch, photos: [] }} />);

    const image = screen.getByAltText('Rolex Submariner');
    expect(image).toHaveAttribute('src', '/images/placeholder-watch.svg');
  });

  it('falls back to the luxury placeholder when the first photo URL is falsy', () => {
    render(<WatchCard watch={{ ...watch, photos: [''] }} />);

    const image = screen.getByAltText('Rolex Submariner');
    expect(image).toHaveAttribute('src', '/images/placeholder-watch.svg');
  });
});
