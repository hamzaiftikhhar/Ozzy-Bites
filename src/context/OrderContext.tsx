'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { CartItem } from '@/context/CartContext';

export type Fulfillment = 'delivery' | 'dinein';
export type PaymentMethod = 'cash' | 'card' | 'jazzcash' | 'easypaisa';
export type OrderStatus =
  | 'placed'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'on_the_way'
  | 'delivered'
  | 'completed';

export type CustomerInfo = {
  name: string;
  phone: string;
  email: string;
  address: string;
  notes: string;
};

export type PlacedOrder = {
  id: string;
  items: CartItem[];
  fulfillment: Fulfillment;
  customer: CustomerInfo;
  payment: PaymentMethod;
  subtotal: number;
  deliveryFee: number;
  total: number;
  status: OrderStatus;
  createdAt: string;
  statusHistory: { status: OrderStatus; at: string }[];
};

type OrderContextValue = {
  fulfillment: Fulfillment;
  setFulfillment: (f: Fulfillment) => void;
  customer: CustomerInfo;
  setCustomer: (c: Partial<CustomerInfo>) => void;
  payment: PaymentMethod;
  setPayment: (p: PaymentMethod) => void;
  sideMenuOpen: boolean;
  openSideMenu: () => void;
  closeSideMenu: () => void;
  toggleSideMenu: () => void;
  orders: PlacedOrder[];
  placeOrder: (items: CartItem[], subtotal: number) => PlacedOrder;
  getOrder: (id: string) => PlacedOrder | undefined;
  advanceOrderDemo: (id: string) => void;
};

const OrderContext = createContext<OrderContextValue | null>(null);
const ORDERS_KEY = 'ozzy-bites-orders';
const FULFILL_KEY = 'ozzy-bites-fulfillment';
const CUSTOMER_KEY = 'ozzy-bites-customer';

const emptyCustomer: CustomerInfo = {
  name: '',
  phone: '',
  email: '',
  address: '',
  notes: '',
};

function makeOrderId() {
  const n = Math.floor(1000 + Math.random() * 9000);
  return `OZ-${n}`;
}

const NEXT_STATUS: Partial<Record<OrderStatus, OrderStatus>> = {
  placed: 'confirmed',
  confirmed: 'preparing',
  preparing: 'ready',
  ready: 'on_the_way',
  on_the_way: 'delivered',
  delivered: 'completed',
};

const NEXT_STATUS_DINEIN: Partial<Record<OrderStatus, OrderStatus>> = {
  placed: 'confirmed',
  confirmed: 'preparing',
  preparing: 'ready',
  ready: 'completed',
};

export function OrderProvider({ children }: { children: React.ReactNode }) {
  const [fulfillment, setFulfillmentState] = useState<Fulfillment>('delivery');
  const [customer, setCustomerState] = useState<CustomerInfo>(emptyCustomer);
  const [payment, setPayment] = useState<PaymentMethod>('cash');
  const [sideMenuOpen, setSideMenuOpen] = useState(false);
  const [orders, setOrders] = useState<PlacedOrder[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const f = localStorage.getItem(FULFILL_KEY) as Fulfillment | null;
      if (f === 'delivery' || f === 'dinein') setFulfillmentState(f);
      const c = localStorage.getItem(CUSTOMER_KEY);
      if (c) setCustomerState({ ...emptyCustomer, ...JSON.parse(c) });
      const o = localStorage.getItem(ORDERS_KEY);
      if (o) setOrders(JSON.parse(o));
    } catch {
      /* ignore */
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(FULFILL_KEY, fulfillment);
  }, [fulfillment, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(customer));
  }, [customer, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  }, [orders, hydrated]);

  const setFulfillment = useCallback((f: Fulfillment) => setFulfillmentState(f), []);
  const setCustomer = useCallback((partial: Partial<CustomerInfo>) => {
    setCustomerState((prev) => ({ ...prev, ...partial }));
  }, []);

  const placeOrder = useCallback(
    (items: CartItem[], subtotal: number) => {
      const deliveryFee = fulfillment === 'delivery' ? (subtotal >= 1500 ? 0 : 99) : 0;
      const now = new Date().toISOString();
      const order: PlacedOrder = {
        id: makeOrderId(),
        items: items.map((i) => ({ ...i })),
        fulfillment,
        customer: { ...customer },
        payment,
        subtotal,
        deliveryFee,
        total: subtotal + deliveryFee,
        status: 'placed',
        createdAt: now,
        statusHistory: [{ status: 'placed', at: now }],
      };
      setOrders((prev) => [order, ...prev].slice(0, 30));
      return order;
    },
    [customer, fulfillment, payment],
  );

  const getOrder = useCallback(
    (id: string) => orders.find((o) => o.id.toUpperCase() === id.toUpperCase()),
    [orders],
  );

  const advanceOrderDemo = useCallback((id: string) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== id) return o;
        const map = o.fulfillment === 'dinein' ? NEXT_STATUS_DINEIN : NEXT_STATUS;
        const next = map[o.status];
        if (!next) return o;
        const at = new Date().toISOString();
        return {
          ...o,
          status: next,
          statusHistory: [...o.statusHistory, { status: next, at }],
        };
      }),
    );
  }, []);

  const value = useMemo<OrderContextValue>(
    () => ({
      fulfillment,
      setFulfillment,
      customer,
      setCustomer,
      payment,
      setPayment,
      sideMenuOpen,
      openSideMenu: () => setSideMenuOpen(true),
      closeSideMenu: () => setSideMenuOpen(false),
      toggleSideMenu: () => setSideMenuOpen((o) => !o),
      orders,
      placeOrder,
      getOrder,
      advanceOrderDemo,
    }),
    [
      fulfillment,
      setFulfillment,
      customer,
      setCustomer,
      payment,
      sideMenuOpen,
      orders,
      placeOrder,
      getOrder,
      advanceOrderDemo,
    ],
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
  confirmed: 'Order confirmed',
  preparing: 'Preparing your food',
  ready: 'Ready',
  on_the_way: 'On the way',
  delivered: 'Delivered',
  completed: 'Completed',
};
