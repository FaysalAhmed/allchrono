import { render, screen } from '@testing-library/react';
import PassportTimeline, { shortHash } from './PassportTimeline';
import type { LedgerEntry } from '@/lib/api';

const entries: LedgerEntry[] = [
  {
    id: 'entry-1',
    type: 'AUTHENTICATED',
    payload: { verdict: 'PASS' },
    prevHash: '0'.repeat(64),
    thisHash: 'a'.repeat(64),
    signer: 'allchrono-passport-v1',
    createdAt: '2026-07-01T00:00:00Z',
  },
  {
    id: 'entry-2',
    type: 'TRANSFERRED',
    payload: { tradeReleased: true },
    prevHash: 'a'.repeat(64),
    thisHash: 'b'.repeat(64),
    signer: 'allchrono-passport-v1',
    createdAt: '2026-07-02T00:00:00Z',
  },
];

describe('PassportTimeline', () => {
  it('shows the serial and a chain-verified badge', () => {
    render(
      <PassportTimeline serial="M882310" verified entries={entries} />,
    );

    expect(screen.getByText('M882310')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Chain verified');
  });

  it('flags failed verification', () => {
    render(
      <PassportTimeline serial="M882310" verified={false} entries={entries} />,
    );

    expect(screen.getByRole('status')).toHaveTextContent(
      'Chain integrity FAILED',
    );
  });

  it('renders ledger entries with labels and hash links', () => {
    render(
      <PassportTimeline serial="M882310" verified entries={entries} />,
    );

    expect(screen.getByText('#1 · Authenticated')).toBeInTheDocument();
    expect(screen.getByText('#2 · Ownership transferred')).toBeInTheDocument();
    expect(
      screen.getByText(`prev: ${shortHash('0'.repeat(64))}`),
    ).toBeInTheDocument();
  });

  it('shows a placeholder when the ledger is empty', () => {
    render(<PassportTimeline serial="M882310" verified entries={[]} />);

    expect(screen.getByText('No ledger entries yet.')).toBeInTheDocument();
  });
});
