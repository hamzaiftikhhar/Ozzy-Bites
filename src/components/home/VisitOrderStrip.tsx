'use client';

import Link from 'next/link';
import { MessageCircle, Phone, MapPin, Clock } from 'lucide-react';
import { siteConfig } from '@/config/site';

export default function VisitOrderStrip() {
  const wa = `https://wa.me/${siteConfig.whatsappDigits}?text=${encodeURIComponent(
    `Hi ${siteConfig.businessName}! I'd like to order.`,
  )}`;

  return (
    <section className="border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-4 py-14 md:grid-cols-[1.2fr_0.8fr] md:items-center md:gap-14 md:px-6 md:py-16">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.28em] text-your-orange">
            Order & visit
          </p>
          <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-your-black dark:text-white md:text-4xl">
            Ready when you are
          </h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-your-ink dark:text-zinc-400 md:text-base">
            Order online, message us on WhatsApp, or visit Opposite Grand City — open{' '}
            {siteConfig.hoursLine2}.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/menu"
              className="rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase tracking-wide text-white transition hover:bg-your-red-dark"
            >
              Order online
            </Link>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md border border-zinc-300 bg-transparent px-5 py-3 text-sm font-bold uppercase tracking-wide text-your-black transition hover:border-your-orange hover:text-your-orange dark:border-zinc-600 dark:text-white dark:hover:border-your-orange"
            >
              <MessageCircle size={16} className="text-[#25D366]" />
              WhatsApp
            </a>
            <Link
              href="/contact"
              className="rounded-md border border-zinc-300 px-5 py-3 text-sm font-bold uppercase tracking-wide text-your-black transition hover:border-your-orange dark:border-zinc-600 dark:text-white dark:hover:border-your-orange"
            >
              Contact & map
            </Link>
          </div>
        </div>

        <ul className="space-y-4 rounded-2xl border border-zinc-200 bg-zinc-50 p-5 dark:border-zinc-800 dark:bg-zinc-900 md:p-6">
          <li className="flex gap-3 text-sm text-your-ink dark:text-zinc-300">
            <MapPin size={18} className="mt-0.5 shrink-0 text-your-orange" />
            <a
              href={siteConfig.mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-your-orange"
            >
              {siteConfig.addressDisplay}
            </a>
          </li>
          <li className="flex gap-3 text-sm text-your-ink dark:text-zinc-300">
            <Phone size={18} className="mt-0.5 shrink-0 text-your-orange" />
            <a href={`tel:${siteConfig.phoneE164}`} className="hover:text-your-orange">
              {siteConfig.phoneDisplay} · {siteConfig.phoneSecondary}
            </a>
          </li>
          <li className="flex gap-3 text-sm text-your-ink dark:text-zinc-300">
            <Clock size={18} className="mt-0.5 shrink-0 text-your-orange" />
            <span>
              {siteConfig.hoursLine1} · {siteConfig.hoursLine2}
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
}
