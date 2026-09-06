'use client';

import React from 'react';
import { Analytics as VercelAnalytics } from '@vercel/analytics/react';
import Analytics from '@/components/Analytics';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import PageTransitionWrapper from '@/components/PageTransitionWrapper';
import CartDrawer from '@/components/CartDrawer';
import SideMenu from '@/components/SideMenu';
import MobileCartBar from '@/components/MobileCartBar';
import { CartProvider } from '@/context/CartContext';
import { OrderProvider } from '@/context/OrderContext';

export default function LayoutClientWrapper({ children }: { children: React.ReactNode }) {
  return (
    <CartProvider>
      <OrderProvider>
        <VercelAnalytics />
        <Analytics />
        <Navbar />
        <SideMenu />
        <PageTransitionWrapper>{children}</PageTransitionWrapper>
        <Footer />
        <CartDrawer />
        <MobileCartBar />
      </OrderProvider>
    </CartProvider>
  );
}
