'use client';

import HeroSection from '@/components/home/HeroSection';
import ExploreMenuSection from '@/components/home/ExploreMenuSection';
import BestsellersSection from '@/components/home/BestsellersSection';
import TopDealsSection from '@/components/home/TopDealsSection';
import ProductRailSection from '@/components/home/ProductRailSection';
import PopularCategorySection from '@/components/home/PopularCategorySection';
import FoodMarquee from '@/components/home/FoodMarquee';
import CustomerFeedbackSection from '@/components/home/CustomerFeedbackSection';
import VisitOrderStrip from '@/components/home/VisitOrderStrip';

const Index = () => {
  return (
    <main className="min-h-screen bg-white dark:bg-zinc-950">
      <HeroSection />
      <ExploreMenuSection />
      <BestsellersSection />
      <TopDealsSection />
      <ProductRailSection
        title="Broast Combos"
        subtitle="Injected broast with bun, fries, and dip."
        itemIds={[110, 111, 112, 6]}
        viewAllHref="/menu?category=Broast"
        tone="default"
      />
      <ProductRailSection
        title="Burgers"
        subtitle="Stacked, crispy, and made when you order."
        itemIds={[24, 23, 22, 21, 20, 25]}
        viewAllHref="/menu?category=Burgers"
        tone="muted"
      />
      <ProductRailSection
        title="Crispy Starters"
        subtitle="Wings, shots, rolls — shareables first."
        itemIds={[3, 4, 8, 9, 1, 2, 7]}
        viewAllHref="/menu?category=Starters"
        tone="default"
      />
      <ProductRailSection
        title="Signature Pizza"
        subtitle="Bold toppings and proper cheese pull."
        itemIds={[40, 41, 42, 43, 50, 51]}
        viewAllHref="/menu?category=Signature%20Pizza"
        tone="dark"
      />
      <ProductRailSection
        title="Sharing Platters"
        subtitle="Built for the table — more food, fair prices."
        itemIds={[30, 31, 80, 85]}
        viewAllHref="/menu?category=Platter"
        tone="muted"
      />
      <PopularCategorySection />
      <FoodMarquee />
      <CustomerFeedbackSection />
      <VisitOrderStrip />
    </main>
  );
};

export default Index;
