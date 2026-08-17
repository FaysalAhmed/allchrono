import { render, screen, fireEvent } from '@testing-library/react';
import WatchImageGallery from './WatchImageGallery';

jest.mock('yet-another-react-lightbox', () => {
  return function MockLightbox({ open, close }: { open: boolean; close: () => void }) {
    if (!open) return null;
    return (
      <div data-testid="lightbox">
        <button onClick={close} data-testid="lightbox-close">Close</button>
      </div>
    );
  };
});

jest.mock('yet-another-react-lightbox/plugins/zoom', () => ({}));
jest.mock('yet-another-react-lightbox/plugins/thumbnails', () => ({}));
jest.mock('yet-another-react-lightbox/styles.css', () => '');
jest.mock('yet-another-react-lightbox/plugins/thumbnails.css', () => '');

describe('WatchImageGallery', () => {
  const singlePhoto = ['/images/watch-1.jpg'];
  const multiplePhotos = ['/images/watch-1.jpg', '/images/watch-2.jpg', '/images/watch-3.jpg'];

  it('renders placeholder when photos array is empty', () => {
    render(<WatchImageGallery photos={[]} brand="Rolex" model="Submariner" />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', '/images/placeholder-watch.svg');
  });

  it('renders the main image with correct alt text', () => {
    render(<WatchImageGallery photos={singlePhoto} brand="Rolex" model="Submariner" />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('src', '/images/watch-1.jpg');
    expect(img).toHaveAttribute('alt', 'Rolex Submariner — photo 1');
  });

  it('shows photo count indicator when multiple photos', () => {
    render(<WatchImageGallery photos={multiplePhotos} brand="Rolex" model="Submariner" />);
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
  });

  it('does not show photo count for single photo', () => {
    render(<WatchImageGallery photos={singlePhoto} brand="Rolex" model="Submariner" />);
    expect(screen.queryByText('1 / 1')).not.toBeInTheDocument();
  });

  it('renders thumbnail strip when multiple photos', () => {
    render(<WatchImageGallery photos={multiplePhotos} brand="Rolex" model="Submariner" />);
    const strip = screen.getByTestId('thumbnail-strip');
    expect(strip).toBeInTheDocument();
    expect(screen.getByTestId('thumbnail-0')).toBeInTheDocument();
    expect(screen.getByTestId('thumbnail-1')).toBeInTheDocument();
    expect(screen.getByTestId('thumbnail-2')).toBeInTheDocument();
  });

  it('does not render thumbnail strip for single photo', () => {
    render(<WatchImageGallery photos={singlePhoto} brand="Rolex" model="Submariner" />);
    expect(screen.queryByTestId('thumbnail-strip')).not.toBeInTheDocument();
  });

  it('changes active photo when thumbnail is clicked', () => {
    render(<WatchImageGallery photos={multiplePhotos} brand="Rolex" model="Submariner" />);
    fireEvent.click(screen.getByTestId('thumbnail-2'));
    const mainImg = screen.getByRole('img', { name: /photo 3/i });
    expect(mainImg).toHaveAttribute('src', '/images/watch-3.jpg');
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
  });

  it('opens lightbox when main image area is clicked', () => {
    render(<WatchImageGallery photos={singlePhoto} brand="Rolex" model="Submariner" />);
    expect(screen.queryByTestId('lightbox')).not.toBeInTheDocument();
    fireEvent.click(screen.getByTestId('gallery-main-image'));
    expect(screen.getByTestId('lightbox')).toBeInTheDocument();
  });

  it('closes lightbox when close button is clicked', () => {
    render(<WatchImageGallery photos={singlePhoto} brand="Rolex" model="Submariner" />);
    fireEvent.click(screen.getByTestId('gallery-main-image'));
    expect(screen.getByTestId('lightbox')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('lightbox-close'));
    expect(screen.queryByTestId('lightbox')).not.toBeInTheDocument();
  });

  it('navigates photos with arrow keys when lightbox is closed', () => {
    render(<WatchImageGallery photos={multiplePhotos} brand="Rolex" model="Submariner" />);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    const img = screen.getByRole('img', { name: /photo 2/i });
    expect(img).toHaveAttribute('src', '/images/watch-2.jpg');
  });

  it('navigates to last photo with left arrow from first photo', () => {
    render(<WatchImageGallery photos={multiplePhotos} brand="Rolex" model="Submariner" />);
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    const img = screen.getByRole('img', { name: /photo 3/i });
    expect(img).toHaveAttribute('src', '/images/watch-3.jpg');
  });

  it('shows passport badge when passport prop is true', () => {
    render(<WatchImageGallery photos={singlePhoto} brand="Rolex" model="Submariner" passport />);
    expect(screen.getByText('AUTHENTICATED PASSPORT')).toBeInTheDocument();
  });

  it('hides passport badge when passport prop is false', () => {
    render(<WatchImageGallery photos={singlePhoto} brand="Rolex" model="Submariner" />);
    expect(screen.queryByText('AUTHENTICATED PASSPORT')).not.toBeInTheDocument();
  });

  it('applies selected border style to active thumbnail', () => {
    render(<WatchImageGallery photos={multiplePhotos} brand="Rolex" model="Submariner" />);
    const thumb0 = screen.getByTestId('thumbnail-0');
    expect(thumb0.className).toContain('border-brand-gold');
  });

  it('shows click to enlarge hint', () => {
    render(<WatchImageGallery photos={singlePhoto} brand="Rolex" model="Submariner" />);
    expect(screen.getByText('Click to enlarge')).toBeInTheDocument();
  });
});
