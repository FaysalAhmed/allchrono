import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import WatchGallery from './WatchGallery';

const photos = [
  'https://example.com/1.jpg',
  'https://example.com/2.jpg',
  'https://example.com/3.jpg',
];

describe('WatchGallery', () => {
  it('renders the luxury placeholder when there are no photos', () => {
    render(<WatchGallery photos={[]} alt="Rolex Submariner" />);

    expect(screen.getByAltText('Rolex Submariner')).toHaveAttribute(
      'src',
      '/images/placeholder-watch.svg',
    );
  });

  it('renders the first photo by default', () => {
    render(<WatchGallery photos={photos} alt="Rolex Submariner" />);
    expect(
      screen.getByAltText('Rolex Submariner — photo 1 of 3'),
    ).toHaveAttribute('src', 'https://example.com/1.jpg');
  });

  it('switches the main photo when a thumbnail is clicked', async () => {
    const user = userEvent.setup();
    render(<WatchGallery photos={photos} alt="Rolex Submariner" />);

    await user.click(screen.getByRole('tab', { name: 'Show photo 3' }));

    expect(
      screen.getByAltText('Rolex Submariner — photo 3 of 3'),
    ).toHaveAttribute('src', 'https://example.com/3.jpg');
    expect(screen.getByRole('tab', { name: 'Show photo 3' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('cycles photos with the next/previous buttons', async () => {
    const user = userEvent.setup();
    render(<WatchGallery photos={photos} alt="Rolex Submariner" />);

    await user.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(
      screen.getByAltText('Rolex Submariner — photo 2 of 3'),
    ).toHaveAttribute('src', 'https://example.com/2.jpg');

    await user.click(screen.getByRole('button', { name: 'Previous photo' }));
    expect(
      screen.getByAltText('Rolex Submariner — photo 1 of 3'),
    ).toHaveAttribute('src', 'https://example.com/1.jpg');
  });

  it('opens a zoom modal on the main photo and closes with Escape', async () => {
    const user = userEvent.setup();
    render(<WatchGallery photos={photos} alt="Rolex Submariner" />);

    await user.click(screen.getByAltText('Rolex Submariner — photo 1 of 3'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('falls back to the placeholder when a photo fails to load', () => {
    render(<WatchGallery photos={['broken.jpg']} alt="Rolex Submariner" />);

    const image = screen.getByAltText('Rolex Submariner — photo 1 of 1');
    fireEvent.error(image);

    expect(image).toHaveAttribute('src', '/images/placeholder-watch.svg');
  });
});
