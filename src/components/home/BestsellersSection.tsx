'use client';

import ProductRailSection from '@/components/home/ProductRailSection';

/** House favorites — horizontal product rail. */
const FEATURED_IDS = [24, 23, 110, 3, 22, 20, 40];

export default function BestsellersSection() {
  return (
    <ProductRailSection
      title="Best Sellers"
      subtitle="What Kot Radha Kishan orders again and again."
      itemIds={FEATURED_IDS}
      viewAllHref="/menu"
      tone="muted"
    />
  );
}
