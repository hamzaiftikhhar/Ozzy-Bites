'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { orderApi, type ApiFulfillment, type ApiOrder, type ApiOrderStatus } from '@/lib/api';

/** UI fulfilment values (kept from the original frontend; "dinein" maps to API "dine_in"). */
export type Fulfillment = 'delivery' | 'dinein' | 'pickup';
export type PaymentMethod = string;
export type OrderStatus = ApiOrderStatus;

export const toApiFulfillment = (f: Fulfillment): ApiFulfillment => (f === 'dinein' ? 'dine_in' : f);
export const fromApiFulfillment = (f: ApiFulfillment): Fulfillment => (f === 'dine_in' ? 'dinein' : f);

export const FULFILLMENT_LABELS: Record<Fulfillment, string> = {
  delivery: 'Delivery',
  dinein: 'Dine in',
  pickup: 'Takeaway',
};

/** Short helper text shown at checkout / order UI. */
export const FULFILLMENT_HINTS: Record<Fulfillment, string> = {
  delivery: 'We bring the order to your address. Delivery fee may apply.',
  dinein: 'Eat at the restaurant. We’ll call your name when the table order is ready.',
  pickup: 'Order ahead and collect from the counter — no delivery fee.',
};

type OrderContextValue = {
  fulfillment: Fulfillment;
  setFulfillment: (f: Fulfillment) => void;
  payment: PaymentMethod;
  setPayment: (p: PaymentMethod) => void;
  sideMenuOpen: boolean;
  openSideMenu: () => void;
  closeSideMenu: () => void;
  toggleSideMenu: () => void;
  /** Server-side order history of the signed-in customer (newest first). */
  orders: ApiOrder[];
  ordersStatus: 'idle' | 'loading' | 'ready' | 'error';
  refreshOrders: () => Promise<void>;
  rememberOrder: (order: ApiOrder) => void;
};

const OrderContext = createContext<OrderContextValue | null>(null);
const FULFILL_KEY = 'ozzy-bites-fulfillment';

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const { status: authStatus } = useAuth();
  const [fulfillment, setFulfillmentState] = useState<Fulfillment>('delivery');
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [orders, setOrders] = useState<ApiOrder[]>([]);
  const [ordersStatus, setOrdersStatus] = useState<OrderContextValue['ordersStatus']>('idle');

  useEffect(() => {
    try {
      const f = localStorage.getItem(FULFILL_KEY);
      if (f === 'delivery' || f === 'dinein' || f === 'pickup') setFulfillmentState(f);
    } catch {
      /* ignore */
    }
  }, []);

  const setFulfillment = useCallback((f: Fulfillment) => {
    setFulfillmentState(f);
    try {
      localStorage.setItem(FULFILL_KEY, f); // a UI preference, not personal data
    } catch {
      /* ignore */
    }
  }, []);

  const refreshOrders = useCallback(async () => {
    setOrdersStatus('loading');
    try {
      const { orders: list } = await orderApi.list();
      setOrders(list);
      setOrdersStatus('ready');
    } catch {
      setOrdersStatus('error');
    }
  }, []);

  useEffect(() => {
    if (authStatus === 'authenticated') void refreshOrders();
    if (authStatus === 'anonymous') {
      setOrders([]);
      setOrdersStatus('idle');
    }
  }, [authStatus, refreshOrders]);

  // Keep "My Orders" in sync when kitchen/admin updates status.
  useEffect(() => {
    if (authStatus !== 'authenticated') return;
    const tick = () => {
      if (document.visibilityState === 'visible') void refreshOrders();
    };
    const t = window.setInterval(tick, 8_000);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [authStatus, refreshOrders]);

  const rememberOrder = useCallback((order: ApiOrder) => {
    setOrders((prev) => [order, ...prev.filter((o) => o.id !== order.id)]);
  }, []);

  const value = useMemo<OrderContextValue>(
    () => ({
      fulfillment,
      setFulfillment,
      payment,
      setPayment,
      sideMenuOpen,
      openSideMenu: () => setSideMenuOpen(true),
      closeSideMenu: () => setSideMenuOpen(false),
      toggleSideMenu: () => setSideMenuOpen((o) => !o),
      orders,
      ordersStatus,
      refreshOrders,
      rememberOrder,
    }),
    [fulfillment, setFulfillment, payment, sideMenuOpen, orders, ordersStatus, refreshOrders, rememberOrder],
  );

  return <OrderContext.Provider value={value}>{children}</OrderContext.Provider>;
}

export function useOrder() {
  const ctx = useContext(OrderContext);
  if (!ctx) throw new Error('useOrder must be used within OrderProvider');
  return ctx;
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  placed: 'Order placed',
  accepted: 'Order confirmed',
  preparing: 'Preparing your food',
  ready: 'Ready',
  out_for_delivery: 'On the way',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

/** Honest, customer-facing explanation of where the order is (never over-claims). */
export function posStatusNote(order: Pick<ApiOrder, 'pos_status' | 'status'>): string {
  if (order.status !== 'placed') return '';
  switch (order.pos_status) {
    case 'sent':
      return 'Your order has been sent to our kitchen system and is waiting to be confirmed.';
    case 'pending':
      return 'Your order is saved and is being sent to our kitchen system.';
    case 'failed':
      return 'Your order is saved. Our staff have been alerted to confirm it — call us if you need help.';
    default:
      return 'Your order is saved and our kitchen will confirm it shortly.';
  }
}
