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
import { AuthProvider } from '@/context/AuthContext';
import { MenuProvider } from '@/context/MenuContext';
import { OrderProvider } from '@/context/OrderContext';
import { FavoritesProvider } from '@/context/FavoritesContext';
import { ThemeProvider } from '@/context/ThemeContext';

export default function LayoutClientWrapper({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
    <AuthProvider>
    <MenuProvider>
    <CartProvider>
      <OrderProvider>
        <FavoritesProvider>
          <VercelAnalytics />
          <Analytics />
          <Navbar />
          <SideMenu />
          <PageTransitionWrapper>{children}</PageTransitionWrapper>
          <Footer />
          <CartDrawer />
          <MobileCartBar />
        </FavoritesProvider>
      </OrderProvider>
    </CartProvider>
    </MenuProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}
