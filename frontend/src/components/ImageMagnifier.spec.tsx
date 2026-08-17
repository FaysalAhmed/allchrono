import { render, screen, fireEvent } from '@testing-library/react';
import ImageMagnifier from './ImageMagnifier';

describe('ImageMagnifier', () => {
  const defaultProps = {
    src: '/images/test-watch.jpg',
    alt: 'Rolex Submariner',
  };

  it('renders the image', () => {
    render(<ImageMagnifier {...defaultProps} />);
    const img = screen.getByRole('img');
    expect(img).toBeInTheDocument();
    expect(img).toHaveAttribute('src', '/images/test-watch.jpg');
    expect(img).toHaveAttribute('alt', 'Rolex Submariner');
  });

  it('hides lens initially', () => {
    render(<ImageMagnifier {...defaultProps} />);
    expect(screen.queryByTestId('magnifier-lens')).not.toBeInTheDocument();
  });

  it('shows lens on mouse enter', () => {
    render(<ImageMagnifier {...defaultProps} />);
    const container = screen.getByTestId('magnifier-container');
    fireEvent.mouseEnter(container);
    expect(screen.getByTestId('magnifier-lens')).toBeInTheDocument();
  });

  it('hides lens on mouse leave', () => {
    render(<ImageMagnifier {...defaultProps} />);
    const container = screen.getByTestId('magnifier-container');
    fireEvent.mouseEnter(container);
    expect(screen.getByTestId('magnifier-lens')).toBeInTheDocument();
    fireEvent.mouseLeave(container);
    expect(screen.queryByTestId('magnifier-lens')).not.toBeInTheDocument();
  });

  it('applies cursor-zoom-in class', () => {
    render(<ImageMagnifier {...defaultProps} />);
    const container = screen.getByTestId('magnifier-container');
    expect(container.className).toContain('cursor-zoom-in');
  });

  it('sets image as non-draggable', () => {
    render(<ImageMagnifier {...defaultProps} />);
    const img = screen.getByRole('img');
    expect(img).toHaveAttribute('draggable', 'false');
  });
});
