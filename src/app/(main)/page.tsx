'use client';

import HeroSection from '@/components/home/HeroSection';
import PopularCategorySection from '@/components/home/PopularCategorySection';
import FlavorExploreSection from '@/components/home/FlavorExploreSection';
import BestsellersSection from '@/components/home/BestsellersSection';
import FoodMarquee from '@/components/home/FoodMarquee';
import CustomerFeedbackSection from '@/components/home/CustomerFeedbackSection';
import VisitOrderStrip from '@/components/home/VisitOrderStrip';

const Index = () => {
  return (
    <main className="min-h-screen bg-white dark:bg-zinc-950">
      <HeroSection />
      <PopularCategorySection />
      <FlavorExploreSection />
      <BestsellersSection />
      <FoodMarquee />
      <CustomerFeedbackSection />
      <VisitOrderStrip />
    </main>
  );
};

export default Index;
