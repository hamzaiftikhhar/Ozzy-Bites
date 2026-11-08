'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { BadgeCheck, LogOut, MapPin, Trash2, UserRound } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ApiError, customerApi, type ApiAddress } from '@/lib/api';
import PhoneLogin from '@/components/auth/PhoneLogin';
import { LoadingSpinner } from '@/components/ui/loading-spinner';

const inputCls = 'w-full rounded-lg border border-gray-200 px-3 py-3 outline-none focus:border-your-orange';

export default function AccountPage() {
  const router = useRouter();
  const { status, customer, updateProfile, logout, clear } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [addresses, setAddresses] = useState<ApiAddress[]>([]);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [addrLabel, setAddrLabel] = useState('');
  const [addrArea, setAddrArea] = useState('');
  const [addrLine, setAddrLine] = useState('');
  const [addrNotes, setAddrNotes] = useState('');

  useEffect(() => {
    if (status !== 'authenticated' || !customer) return;
    setName(customer.name ?? '');
    setEmail(customer.email ?? '');
    customerApi.addresses().then((r) => setAddresses(r.addresses)).catch(() => {});
  }, [status, customer]);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setMessage('');
    try {
      await fn();
      setMessage(ok);
    } catch (e) {
      setMessage(e instanceof ApiError ? e.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  };

  if (status === 'loading') {
    return (
      <div className="flex min-h-[60vh] items-center justify-center pt-20">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <div className="mx-auto max-w-2xl px-4 py-10 md:px-6">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-your-orange/10 text-your-orange">
            <UserRound size={24} />
          </span>
          <div>
            <h1 className="text-3xl font-bold text-your-black">My Account</h1>
            <p className="text-sm text-your-ink">Your details and saved addresses</p>
          </div>
        </div>

        {status === 'anonymous' || !customer ? (
          <div className="mt-8">
            <PhoneLogin title="Sign in or register" />
          </div>
        ) : (
          <div className="mt-8 space-y-8">
            <section className="space-y-4">
              <div className="flex items-center justify-between rounded-lg border border-gray-100 px-3 py-3">
                <div>
                  <span className="block text-sm font-semibold">Phone</span>
                  <span className="text-sm text-your-ink">{customer.phone_number}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-bold uppercase text-emerald-700">
                  <BadgeCheck size={16} /> Verified
                </span>
              </div>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold">Name</span>
                <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </label>
              <label className="block">
                <span className="mb-1 block text-sm font-semibold">Email (optional)</span>
                <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
              <button
                type="button"
                disabled={busy || !name.trim()}
                onClick={() => void run(() => updateProfile({ name: name.trim(), email: email.trim() }), 'Saved.')}
                className="rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white disabled:bg-gray-300"
              >
                Save details
              </button>
            </section>

            <section className="space-y-4">
              <h2 className="text-lg font-bold uppercase text-your-black">Saved addresses</h2>
              {addresses.length === 0 ? (
                <p className="text-sm text-your-ink">No saved addresses yet — add one below.</p>
              ) : (
                <ul className="space-y-3">
                  {addresses.map((a) => (
                    <li key={a.id} className="flex items-start justify-between gap-3 rounded-xl border border-gray-100 p-4">
                      <div className="flex gap-2 text-sm">
                        <MapPin size={16} className="mt-0.5 shrink-0 text-your-orange" />
                        <div>
                          <p className="font-semibold text-your-black">
                            {a.label || 'Address'} {a.is_default ? <span className="text-xs text-your-orange">· Default</span> : null}
                          </p>
                          <p className="text-your-ink">
                            {a.area ? `${a.area} · ` : ''}
                            {a.address_line_1}
                          </p>
                          {!a.is_default && (
                            <button
                              type="button"
                              className="mt-1 text-xs font-bold uppercase text-your-orange"
                              onClick={() =>
                                void run(async () => {
                                  const { address_line_1, ...rest } = a;
                                  await customerApi.updateAddress(a.id, { ...rest, address_line_1, is_default: true });
                                  setAddresses((await customerApi.addresses()).addresses);
                                }, 'Default address updated.')
                              }
                            >
                              Make default
                            </button>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        aria-label="Delete address"
                        className="text-gray-400 hover:text-your-orange"
                        onClick={() =>
                          void run(async () => {
                            await customerApi.deleteAddress(a.id);
                            setAddresses((await customerApi.addresses()).addresses);
                          }, 'Address removed.')
                        }
                      >
                        <Trash2 size={16} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              <div className="space-y-3 rounded-xl border border-dashed border-gray-200 p-4">
                <p className="text-sm font-bold uppercase text-your-black">Add address</p>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Label (optional)</span>
                  <input
                    className={inputCls}
                    value={addrLabel}
                    onChange={(e) => setAddrLabel(e.target.value)}
                    placeholder="Home, Office…"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Area</span>
                  <input
                    className={inputCls}
                    value={addrArea}
                    onChange={(e) => setAddrArea(e.target.value)}
                    placeholder="Grand City"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Full address</span>
                  <input
                    className={inputCls}
                    value={addrLine}
                    onChange={(e) => setAddrLine(e.target.value)}
                    placeholder="House / street"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-sm font-semibold">Delivery notes (optional)</span>
                  <input
                    className={inputCls}
                    value={addrNotes}
                    onChange={(e) => setAddrNotes(e.target.value)}
                    placeholder="Gate code, landmark…"
                  />
                </label>
                <button
                  type="button"
                  disabled={busy || addrLine.trim().length < 8}
                  onClick={() =>
                    void run(async () => {
                      await customerApi.createAddress({
                        label: addrLabel.trim() || undefined,
                        area: addrArea.trim() || undefined,
                        address_line_1: addrLine.trim(),
                        delivery_instructions: addrNotes.trim() || undefined,
                        is_default: addresses.length === 0,
                      });
                      setAddresses((await customerApi.addresses()).addresses);
                      setAddrLabel('');
                      setAddrArea('');
                      setAddrLine('');
                      setAddrNotes('');
                    }, 'Address saved.')
                  }
                  className="rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white disabled:bg-gray-300"
                >
                  Save address
                </button>
              </div>
            </section>

            {message && <p className="text-sm font-semibold text-your-orange">{message}</p>}

            <section className="flex flex-wrap gap-3 border-t border-gray-100 pt-6">
              <Link href="/track" className="rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase">
                My orders
              </Link>
              <button
                type="button"
                onClick={() => void logout().then(() => router.push('/'))}
                className="inline-flex items-center gap-2 rounded-md border border-gray-200 px-5 py-3 text-sm font-bold uppercase"
              >
                <LogOut size={16} /> Sign out
              </button>
              <button
                type="button"
                className="px-2 py-3 text-xs font-bold uppercase text-your-ink hover:text-your-orange"
                onClick={() => {
                  if (!window.confirm('Delete your account? Your saved details will be removed. Past orders are kept anonymously for our records.')) return;
                  void run(async () => {
                    await customerApi.deleteAccount();
                    clear();
                    router.push('/');
                  }, 'Account deleted.');
                }}
              >
                Delete my account
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
