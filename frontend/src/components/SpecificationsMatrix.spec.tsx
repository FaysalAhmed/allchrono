import { render, screen } from '@testing-library/react';
import SpecificationsMatrix from './SpecificationsMatrix';
import type { Watch } from '@/lib/api';

const watch: Watch = {
  id: 'watch-1',
  slug: 'rolex-submariner-date-ref-126610ln',
  referenceNumber: '126610LN',
  brand: 'Rolex',
  model: 'Submariner Date',
  askingPrice: 12500,
  condition: 'Excellent',
  yearOfProduction: 2021,
  caseMaterial: 'Steel',
  braceletMaterial: 'Steel',
  caseDiameter: '41mm',
  bezelMaterial: 'Black ceramic',
  waterResistance: '300m / 30atm',
  dialColor: 'Black',
  movement: 'Automatic',
  powerReserve: '70h',
  caliber: 'Cal. 3230',
  boxAndPapers: true,
  photos: ['https://images.example.com/1.jpg'],
  serialNumber: 'M882310',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
  seller: { id: 'seller-1', firstName: 'Amara', lastName: 'Okafor' },
  passport: { id: 'passport-1', serialNumber: 'M882310' },
  status: 'AVAILABLE',
  available: true,
};

describe('SpecificationsMatrix', () => {
  it('renders the three specification groups', () => {
    render(<SpecificationsMatrix watch={watch} />);

    expect(screen.getByText('Basic Information')).toBeInTheDocument();
    expect(screen.getByText('Caliber & Movement')).toBeInTheDocument();
    expect(screen.getByText('Case & Dial')).toBeInTheDocument();
  });

  it('renders known attribute values', () => {
    render(<SpecificationsMatrix watch={watch} />);

    expect(screen.getByText('2021')).toBeInTheDocument();
    expect(screen.getByText('Cal. 3230')).toBeInTheDocument();
    expect(screen.getByText('300m / 30atm')).toBeInTheDocument();
    expect(screen.getByText('Yes')).toBeInTheDocument();
  });

  it('omits rows whose values are absent', () => {
    render(
      <SpecificationsMatrix
        watch={{
          ...watch,
          yearOfProduction: null,
          movement: null,
          powerReserve: null,
          caseDiameter: null,
        }}
      />,
    );

    expect(screen.queryByText('Year of production')).not.toBeInTheDocument();
    expect(screen.queryByText('Movement')).not.toBeInTheDocument();
    expect(screen.queryByText('Power reserve')).not.toBeInTheDocument();
    expect(screen.queryByText('Case diameter')).not.toBeInTheDocument();
  });
});
