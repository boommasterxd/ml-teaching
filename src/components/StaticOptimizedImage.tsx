import type { ComponentProps } from 'react';

/** Renders native Next.js image props without inline styles in static HTML. */
export default function StaticOptimizedImage({
  alt,
  ...props
}: ComponentProps<'img'> & { alt: string }) {
  return <img {...props} alt={alt} style={undefined} />;
}
