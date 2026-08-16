import { render, screen, fireEvent } from '@testing-library/react';
import WatchImage from './WatchImage';

describe('WatchImage Component', () => {
  it('renders SVG placeholder when src is missing', () => {
    render(<WatchImage src={null} alt="Rolex Submariner" />);
    const img = screen.getByAltText('Rolex Submariner');
    expect(img).toBeInTheDocument();
    expect(img.getAttribute('src')).toContain('placeholder-watch.svg');
  });

  it('renders SVG placeholder when src is a mock dev domain', () => {
    render(
      <WatchImage
        src="https://images.allchrono.dev/rolex-123.jpg"
        alt="Rolex Submariner"
      />,
    );
    const img = screen.getByAltText('Rolex Submariner');
    expect(img).toBeInTheDocument();
    expect(img.getAttribute('src')).toContain('placeholder-watch.svg');
  });

  it('renders valid image URL and falls back to placeholder on load error', () => {
    render(
      <WatchImage
        src="https://valid-domain.com/watch.jpg"
        alt="Rolex Submariner"
      />,
    );
    const img = screen.getByAltText('Rolex Submariner');
    expect(img.getAttribute('src')).toContain('valid-domain.com');

    // Trigger image load error
    fireEvent.error(img);

    expect(img.getAttribute('src')).toContain('placeholder-watch.svg');
  });
});
