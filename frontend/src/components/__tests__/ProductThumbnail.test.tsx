import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ProductThumbnail } from '../ProductThumbnail';

describe('ProductThumbnail', () => {
  it('requests a photo sized for the thumbnail, not the original', () => {
    render(
      <ProductThumbnail
        product={{ name: 'Motor', imageUrl: 'https://images.unsplash.com/photo-1' }}
        size={40}
      />
    );
    const src = new URL(screen.getByAltText('Motor').getAttribute('src')!);
    expect(src.searchParams.get('w')).toBe('80');
  });

  it('shows a labelled icon when the product has no photo', () => {
    render(<ProductThumbnail product={{ name: 'Motor', imageUrl: '' }} size={40} />);
    expect(screen.queryByAltText('Motor')).not.toBeInTheDocument();
    expect(screen.getByTitle('Motor')).toBeInTheDocument();
  });
});
