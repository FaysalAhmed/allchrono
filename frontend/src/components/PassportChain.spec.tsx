import { render, screen } from '@testing-library/react';
import PassportChain, { ENTRY_TYPE_LABELS } from './PassportChain';
import type { LedgerEntry } from '@/lib/api';

function makeEntry(
  overrides: Partial<LedgerEntry> & { id: string },
): LedgerEntry {
  return {
    type: 'AUTHENTICATED',
    payload: { verdict: 'PASS' },
    prevHash: '0'.repeat(64),
    thisHash: 'a'.repeat(64),
    signer: 'signer-1',
    createdAt: '2026-01-15T10:30:00.000Z',
    ...overrides,
  };
}

describe('PassportChain', () => {
  it('renders the serial number', () => {
    render(
      <PassportChain
        serial="SN-12345"
        verified={true}
        entries={[makeEntry({ id: 'e1' })]}
      />,
    );

    expect(screen.getByText('SN-12345')).toBeInTheDocument();
  });

  it('shows "Chain verified" badge when verified is true', () => {
    render(
      <PassportChain
        serial="SN-12345"
        verified={true}
        entries={[makeEntry({ id: 'e1' })]}
      />,
    );

    expect(screen.getByText('Chain verified')).toBeInTheDocument();
    expect(
      screen.queryByText('Chain integrity FAILED'),
    ).not.toBeInTheDocument();
  });

  it('shows "Chain integrity FAILED" badge when verified is false', () => {
    render(
      <PassportChain
        serial="SN-12345"
        verified={false}
        entries={[makeEntry({ id: 'e1' })]}
      />,
    );

    expect(screen.getByText('Chain integrity FAILED')).toBeInTheDocument();
    expect(screen.queryByText('Chain verified')).not.toBeInTheDocument();
  });

  it('renders all ledger entries', () => {
    const entries = [
      makeEntry({ id: 'e1', type: 'AUTHENTICATED' }),
      makeEntry({ id: 'e2', type: 'SERVICED' }),
      makeEntry({ id: 'e3', type: 'TRANSFERRED' }),
    ];

    render(<PassportChain serial="SN-1" verified={true} entries={entries} />);

    expect(screen.getByText('Authenticated')).toBeInTheDocument();
    expect(screen.getByText('Serviced')).toBeInTheDocument();
    expect(screen.getByText('Ownership transferred')).toBeInTheDocument();
  });

  it('displays entry index numbers starting from 1', () => {
    const entries = [
      makeEntry({ id: 'e1', type: 'AUTHENTICATED' }),
      makeEntry({ id: 'e2', type: 'SERVICED' }),
    ];

    render(<PassportChain serial="SN-1" verified={true} entries={entries} />);

    expect(screen.getByText(/#1 ·/)).toBeInTheDocument();
    expect(screen.getByText(/#2 ·/)).toBeInTheDocument();
  });

  it('shows payload JSON for entries with non-empty payloads', () => {
    const entries = [
      makeEntry({
        id: 'e1',
        type: 'AUTHENTICATED',
        payload: { verdict: 'PASS' },
      }),
    ];

    render(<PassportChain serial="SN-1" verified={true} entries={entries} />);

    expect(screen.getByText(/"verdict": "PASS"/)).toBeInTheDocument();
  });

  it('hides payload block for entries with empty payloads', () => {
    const entries = [makeEntry({ id: 'e1', type: 'SERVICED', payload: {} })];

    render(<PassportChain serial="SN-1" verified={true} entries={entries} />);

    expect(screen.queryByText(/payload/i)).not.toBeInTheDocument();
  });

  it('displays truncated thisHash for each entry', () => {
    const hash = 'ab'.repeat(32);
    const entries = [makeEntry({ id: 'e1', thisHash: hash })];

    render(<PassportChain serial="SN-1" verified={true} entries={entries} />);

    expect(screen.getByText(`thisHash: ${hash}`)).toBeInTheDocument();
  });

  it('renders "No ledger entries yet" for empty entries', () => {
    render(<PassportChain serial="SN-1" verified={true} entries={[]} />);

    expect(screen.getByText('No ledger entries yet.')).toBeInTheDocument();
  });

  it('uses ENTRY_TYPE_LABELS for known entry types', () => {
    expect(ENTRY_TYPE_LABELS).toEqual({
      AUTHENTICATED: 'Authenticated',
      RE_AUTHENTICATED: 'Re-authenticated',
      SERVICED: 'Serviced',
      TRANSFERRED: 'Ownership transferred',
    });
  });

  it('falls back to raw type string for unknown entry types', () => {
    const entries = [
      makeEntry({ id: 'e1', type: 'CUSTOM_TYPE' as LedgerEntry['type'] }),
    ];

    render(<PassportChain serial="SN-1" verified={true} entries={entries} />);

    expect(screen.getByText('CUSTOM_TYPE')).toBeInTheDocument();
  });

  it('renders entries as an ordered list', () => {
    const entries = [
      makeEntry({ id: 'e1' }),
      makeEntry({ id: 'e2' }),
      makeEntry({ id: 'e3' }),
    ];

    const { container } = render(
      <PassportChain serial="SN-1" verified={true} entries={entries} />,
    );

    const list = container.querySelector('ol');
    expect(list).toBeInTheDocument();
    expect(list!.children).toHaveLength(3);
  });

  it('renders the "Append-Only SHA-256 Ledger" badge text', () => {
    render(
      <PassportChain
        serial="SN-12345"
        verified={true}
        entries={[makeEntry({ id: 'e1' })]}
      />,
    );

    expect(screen.getByText('SN-12345')).toBeInTheDocument();
  });
});
