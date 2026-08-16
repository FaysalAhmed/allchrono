import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WatchGallery from './WatchGallery';

const photos = [
  'https://images.example.com/1.jpg',
  'https://images.example.com/2.jpg',
  'https://images.example.com/3.jpg',
];

describe('WatchGallery', () => {
  it('renders the main photo and thumbnails', () => {
    render(<WatchGallery photos={photos} brand="Rolex" model="Submariner" />);

    const main = screen.getByRole('button', { name: 'Open image viewer' });
    expect(main.querySelector('img')).toHaveAttribute(
      'src',
      'https://images.example.com/1.jpg',
    );
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });

  it('switches the main photo when a thumbnail is selected', async () => {
    const user = userEvent.setup();
    render(<WatchGallery photos={photos} brand="Rolex" model="Submariner" />);

    await user.click(screen.getByRole('tab', { name: 'Show photo 2' }));

    const main = screen.getByRole('button', { name: 'Open image viewer' });
    expect(main.querySelector('img')).toHaveAttribute(
      'src',
      'https://images.example.com/2.jpg',
    );
  });

  it('opens and closes the zoom dialog', async () => {
    const user = userEvent.setup();
    render(<WatchGallery photos={photos} brand="Rolex" model="Submariner" />);

    await user.click(screen.getByRole('button', { name: 'Open image viewer' }));

    const dialog = screen.getByRole('dialog', { name: 'Image viewer' });
    expect(dialog).toBeInTheDocument();
    expect(dialog.querySelector('img')).toHaveAttribute(
      'src',
      'https://images.example.com/1.jpg',
    );

    await user.click(screen.getByRole('button', { name: 'Close image viewer' }));
    expect(
      screen.queryByRole('dialog', { name: 'Image viewer' }),
    ).not.toBeInTheDocument();
  });

  it('closes the zoom dialog on Escape', async () => {
    const user = userEvent.setup();
    render(<WatchGallery photos={photos} brand="Rolex" model="Submariner" />);

    await user.click(screen.getByRole('button', { name: 'Open image viewer' }));
    expect(
      screen.getByRole('dialog', { name: 'Image viewer' }),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('dialog', { name: 'Image viewer' }),
    ).not.toBeInTheDocument();
  });

  it('shows a placeholder when there are no photos', () => {
    render(<WatchGallery photos={[]} brand="Rolex" model="Submariner" />);

    expect(screen.getByText('No photo')).toBeInTheDocument();
  });
});
