'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { adminApi, type AdminOrder } from '@/lib/adminApi';
import { flashDocumentTitle, playNewOrderChime } from '@/lib/adminChime';

const MUTE_KEY = 'ozb_admin_alerts_muted';
const POLL_MS = 12_000;

export type OrderAlert = {
  id: string;
  order_number: string;
  fulfillment_type: string;
  total_minor: number;
  customer_name?: string;
};

export function useAdminOrderAlerts(enabled: boolean) {
  const [muted, setMutedState] = useState(false);
  const [pending, setPending] = useState<OrderAlert[]>([]);
  const knownIds = useRef<Set<string> | null>(null);
  const primed = useRef(false);

  useEffect(() => {
    try {
      setMutedState(localStorage.getItem(MUTE_KEY) === '1');
    } catch {
      /* ignore */
    }
  }, []);

  const setMuted = useCallback((next: boolean) => {
    setMutedState(next);
    try {
      localStorage.setItem(MUTE_KEY, next ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, []);

  const dismiss = useCallback((id?: string) => {
    setPending((list) => (id ? list.filter((x) => x.id !== id) : []));
  }, []);

  const poll = useCallback(async () => {
    if (!enabled) return;
    try {
      const { orders } = await adminApi.orders();
      const ids = new Set(orders.map((o) => o.id));
      if (!primed.current || !knownIds.current) {
        knownIds.current = ids;
        primed.current = true;
        return;
      }
      const fresh: AdminOrder[] = orders.filter((o) => !knownIds.current!.has(o.id));
      knownIds.current = ids;
      if (!fresh.length) return;

      const alerts: OrderAlert[] = fresh.map((o) => ({
        id: o.id,
        order_number: o.order_number,
        fulfillment_type: o.fulfillment_type,
        total_minor: o.total_minor,
        customer_name: o.customer?.name,
      }));
      setPending((prev) => [...alerts, ...prev].slice(0, 6));

      if (!muted) {
        void playNewOrderChime();
        const n = alerts.length;
        flashDocumentTitle(
          n === 1 ? `New order ${alerts[0].order_number}` : `${n} new orders — Ozzy Bites`,
        );
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          try {
            new Notification('Ozzy Bites — new order', {
              body:
                n === 1
                  ? `${alerts[0].order_number} · ${alerts[0].customer_name || 'Customer'}`
                  : `${n} orders just came in`,
              silent: true,
            });
          } catch {
            /* ignore */
          }
        }
      }
    } catch {
      /* keep polling; auth errors handled by page refresh */
    }
  }, [enabled, muted]);

  useEffect(() => {
    if (!enabled) {
      knownIds.current = null;
      primed.current = false;
      return;
    }
    void poll();
    const t = window.setInterval(() => void poll(), POLL_MS);
    return () => window.clearInterval(t);
  }, [enabled, poll]);

  const enableBrowserNotifications = useCallback(async () => {
    if (typeof Notification === 'undefined') return false;
    if (Notification.permission === 'granted') return true;
    if (Notification.permission === 'denied') return false;
    const result = await Notification.requestPermission();
    return result === 'granted';
  }, []);

  return { muted, setMuted, pending, dismiss, enableBrowserNotifications };
}
