'use client';

import { useCallback, useEffect, useState } from 'react';
import { AdminApiError, adminApi, fulfillmentLabel, moneyPkr, type SalesReport } from '@/lib/adminApi';

const RANGES = [
  { id: 'today' as const, label: 'Today' },
  { id: 'week' as const, label: '7 days' },
  { id: 'month' as const, label: '30 days' },
];

export function SalesReportPanel() {
  const [range, setRange] = useState<'today' | 'week' | 'month'>('today');
  const [report, setReport] = useState<SalesReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async (r: typeof range) => {
    setBusy(true);
    setError('');
    try {
      setReport(await adminApi.salesReport(r));
    } catch (e) {
      setError(e instanceof AdminApiError ? e.message : e instanceof Error ? e.message : 'Could not load report');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    void load(range);
  }, [range, load]);

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-stone-900">Sales summary</h2>
          <p className="text-xs text-stone-500">
            {report?.range.label || '…'} · excludes cancelled revenue
          </p>
        </div>
        <div className="flex rounded-lg border border-stone-300 bg-white p-0.5">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-bold transition ${
                range === r.id ? 'bg-stone-900 text-white' : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-900">{error}</p>
      )}

      {busy && !report && <p className="text-sm text-stone-500">Loading report…</p>}

      {report && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              { label: 'Revenue', value: moneyPkr(report.totals.revenue_minor) },
              { label: 'Orders', value: String(report.totals.orders) },
              { label: 'Completed', value: String(report.totals.completed) },
              { label: 'Avg ticket', value: moneyPkr(report.totals.avg_order_minor) },
            ].map((card) => (
              <div key={card.label} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
                <p className="text-[11px] font-bold uppercase tracking-wide text-stone-500">{card.label}</p>
                <p className="mt-2 text-2xl font-bold tracking-tight text-stone-900">{card.value}</p>
              </div>
            ))}
          </div>

          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
            <h3 className="text-sm font-bold text-stone-900">By fulfillment</h3>
            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {report.by_fulfillment.map((row) => {
                const share =
                  report.totals.revenue_minor > 0
                    ? Math.round((row.revenue_minor / report.totals.revenue_minor) * 100)
                    : 0;
                return (
                  <div key={row.type} className="rounded-xl border border-stone-100 bg-stone-50 p-4">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-bold text-stone-900">{fulfillmentLabel(row.type)}</p>
                      <p className="text-xs font-semibold text-stone-500">{share}%</p>
                    </div>
                    <p className="mt-2 text-xl font-bold text-stone-900">{moneyPkr(row.revenue_minor)}</p>
                    <p className="mt-1 text-xs text-stone-500">
                      {row.orders} order{row.orders === 1 ? '' : 's'}
                      {row.cancelled > 0 ? ` · ${row.cancelled} cancelled` : ''}
                    </p>
                    <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-stone-200">
                      <div className="h-full rounded-full bg-[#E4002B]" style={{ width: `${share}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="border-b border-stone-200 px-4 py-3">
              <h3 className="text-sm font-bold text-stone-900">Daily breakdown</h3>
            </div>
            {report.by_day.length === 0 ? (
              <p className="px-4 py-10 text-center text-sm text-stone-500">No orders in this period.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full text-left text-sm">
                  <thead className="border-b border-stone-200 bg-stone-50 text-[11px] font-bold uppercase tracking-wide text-stone-500">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3 text-right">Orders</th>
                      <th className="px-4 py-3 text-right">Delivery</th>
                      <th className="px-4 py-3 text-right">Dine in</th>
                      <th className="px-4 py-3 text-right">Takeaway</th>
                      <th className="px-4 py-3 text-right">Revenue</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {[...report.by_day].reverse().map((d) => (
                      <tr key={d.date} className="text-stone-800">
                        <td className="px-4 py-3 font-medium">
                          {new Date(d.date + 'T12:00:00').toLocaleDateString(undefined, {
                            weekday: 'short',
                            month: 'short',
                            day: 'numeric',
                          })}
                        </td>
                        <td className="px-4 py-3 text-right">{d.orders}</td>
                        <td className="px-4 py-3 text-right">{d.delivery}</td>
                        <td className="px-4 py-3 text-right">{d.dine_in}</td>
                        <td className="px-4 py-3 text-right">{d.pickup}</td>
                        <td className="px-4 py-3 text-right font-semibold">{moneyPkr(d.revenue_minor)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
