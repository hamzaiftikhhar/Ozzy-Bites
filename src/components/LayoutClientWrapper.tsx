'use client';

import React, { useEffect } from 'react';
import { usePathname } from 'next/navigation';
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
  const pathname = usePathname();
  const isAdmin = pathname?.startsWith('/admin');

  // Admin UI is light-only. Site dark-mode remaps break table/input contrast.
  useEffect(() => {
    if (!isAdmin) return;
    const root = document.documentElement;
    root.classList.remove('dark');
    root.style.colorScheme = 'light';
    root.dataset.adminLight = '1';
    return () => {
      delete root.dataset.adminLight;
    };
  }, [isAdmin]);

  if (isAdmin) {
    return (
      <>
        <VercelAnalytics />
        <Analytics />
        {children}
      </>
    );
  }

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
