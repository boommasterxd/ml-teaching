import { expect, it, vi } from 'vitest';
import ImageGalleryRows from '@/components/ImageGalleryRows';
import { render } from '@testing-library/react';

it('updates the scroll extent when rows are added and removed at a fixed column count', () => {
  const props = {
    scrollContainerRef: { current: null },
    showRows: false,
    selectedIds: new Set<string>(),
    isSelectionMode: false,
    onToggleSelect: vi.fn(),
    onImageClick: vi.fn(),
  };
  const images = Array.from({ length: 5 }, (_, index) => ({
    id: String(index),
    dataUrl: '',
    featureArray: [],
  }));
  const singleRow = images.slice(0, 1);
  const { container, rerender } = render(<ImageGalleryRows {...props} images={singleRow} />);
  const height = () => Number.parseFloat(getComputedStyle(container.firstElementChild!).height);
  const initial = height();
  expect(initial).toBeGreaterThan(0);
  rerender(<ImageGalleryRows {...props} images={images} />);
  expect(height()).toBe(initial * 2);
  rerender(<ImageGalleryRows {...props} images={singleRow} />);
  expect(height()).toBe(initial);
});
