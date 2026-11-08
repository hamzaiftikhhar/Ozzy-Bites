'use client';

import { useEffect, useState } from 'react';
import { MessageCircle, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

type Props = {
  title?: string;
  subtitle?: string;
  onSuccess?: () => void;
};

/** Mobile number → WhatsApp code → signed in. Follows the checkout form styling. */
export default function PhoneLogin({
  title = 'Verify your number',
  subtitle = 'We’ll send a 6-digit code to your WhatsApp. Verified numbers stay signed in on this device.',
  onSuccess,
}: Props) {
  const { requestOtp, verifyOtp } = useAuth();
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [stage, setStage] = useState<'phone' | 'code'>('phone');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [devCode, setDevCode] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  // Temporary local pass-through: set NEXT_PUBLIC_DEV_OTP=123456 in .env.local
  // while the API runs with WHATSAPP_PROVIDER=mock + DEV_FIXED_OTP=123456.
  const fixedDevOtp = process.env.NEXT_PUBLIC_DEV_OTP?.trim() || null;

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const send = async () => {
    setError('');
    if (phone.replace(/\D/g, '').length < 10) {
      setError('Enter your mobile number, e.g. 0300 1234567');
      return;
    }
    setBusy(true);
    try {
      const r = await requestOtp(phone);
      setStage('code');
      setCode('');
      setCooldown(r.resend_in_seconds);
      // Prefer API-returned mock code; fall back to local fixed OTP for temporary pass-through.
      setDevCode(r.dev_otp ?? fixedDevOtp);
      if (!r.dev_otp && fixedDevOtp) setCode(fixedDevOtp);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'rate_limited') {
        const wait = (err.details as { retry_after_seconds?: number } | undefined)?.retry_after_seconds;
        if (wait && stage === 'code') setCooldown(Math.ceil(wait));
      }
      setError(err instanceof ApiError ? err.message : 'Could not send the code.');
    } finally {
      setBusy(false);
    }
  };

  const verify = async () => {
    setError('');
    if (!/^\d{6}$/.test(code)) {
      setError('Enter the 6-digit code');
      return;
    }
    setBusy(true);
    try {
      await verifyOtp(phone, code);
      onSuccess?.();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not verify the code.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-xl border border-gray-100 p-4" data-testid="phone-login">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#25D366]/10 text-[#25D366]">
          <MessageCircle size={20} />
        </span>
        <div>
          <p className="font-bold text-your-black">{title}</p>
          <p className="text-sm text-your-ink">{subtitle}</p>
        </div>
      </div>

      {stage === 'phone' ? (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">Mobile number</span>
            <input
              className="w-full rounded-lg border border-gray-200 px-3 py-3 outline-none focus:border-your-orange"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="03XX XXX XXXX"
              inputMode="tel"
              autoComplete="tel"
              name="phone"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-md bg-[#25D366] py-3 text-sm font-bold uppercase text-white hover:brightness-95 disabled:opacity-60"
          >
            {busy ? 'Sending…' : 'Send code on WhatsApp'}
          </button>
        </form>
      ) : (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          <p className="text-sm text-your-ink">
            Code sent to <strong className="text-your-black">{phone}</strong>.{' '}
            <button type="button" className="font-semibold text-your-orange" onClick={() => setStage('phone')}>
              Change
            </button>
          </p>
          {(devCode || fixedDevOtp) && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950" data-testid="dev-otp">
              Dev WhatsApp bypass — use code{' '}
              <strong className="tracking-widest">{devCode || fixedDevOtp}</strong>
              {fixedDevOtp && !devCode ? ' (NEXT_PUBLIC_DEV_OTP)' : ''}
            </p>
          )}
          <label className="block">
            <span className="mb-1 block text-sm font-semibold">6-digit code</span>
            <input
              className="w-full rounded-lg border border-gray-200 px-3 py-3 text-lg font-bold tracking-[0.4em] outline-none focus:border-your-orange"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
              inputMode="numeric"
              autoComplete="one-time-code"
              name="otp"
            />
          </label>
          <button
            type="submit"
            disabled={busy}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-your-orange py-3 text-sm font-bold uppercase text-white hover:bg-your-red-dark disabled:opacity-60"
          >
            <ShieldCheck size={16} />
            {busy ? 'Verifying…' : 'Verify & continue'}
          </button>
          <button
            type="button"
            disabled={busy || cooldown > 0}
            onClick={() => void send()}
            className="w-full py-1 text-xs font-bold uppercase text-your-ink disabled:opacity-50"
          >
            {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
          </button>
        </form>
      )}

      {error && <p className="mt-3 text-sm font-semibold text-your-orange" role="alert">{error}</p>}
    </div>
  );
}
