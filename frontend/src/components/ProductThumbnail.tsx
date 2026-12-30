import React from 'react';
import { Avatar, type SxProps, type Theme } from '@mui/material';
import { ImageOutlined } from '@mui/icons-material';
import type { Product } from '@shared/types';
import { optimizeImageUrl } from '../utils/imageUrl';

interface ProductThumbnailProps {
  product: Pick<Product, 'name' | 'imageUrl'>;
  /** Rendered width and height in CSS pixels. */
  size: number;
  sx?: SxProps<Theme>;
}

/**
 * Small square product photo for lists and tables. Requests an image sized for
 * the thumbnail (twice its CSS size, for dense screens) instead of the
 * multi-megabyte original, and shows an icon when the photo cannot load.
 *
 * @example
 * <ProductThumbnail product={item.product} size={40} sx={{ mr: 1 }} />
 */
export const ProductThumbnail: React.FC<ProductThumbnailProps> = ({ product, size, sx }) => (
  <Avatar
    src={optimizeImageUrl(product.imageUrl, { width: size * 2 }) || undefined}
    alt={product.name}
    variant='rounded'
    sx={[{ width: size, height: size }, ...(Array.isArray(sx) ? sx : [sx])]}
  >
    <ImageOutlined titleAccess={product.name} />
  </Avatar>
);
