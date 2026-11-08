'use client';

import Link from 'next/link';
import { MessageCircle, Phone, MapPin } from 'lucide-react';
import { siteConfig } from '@/config/site';

export default function VisitOrderStrip() {
  const wa = `https://wa.me/${siteConfig.whatsappDigits}?text=${encodeURIComponent(
    `Hi ${siteConfig.businessName}! I'd like to order.`,
  )}`;

  return (
    <section className="border-t border-gray-100 bg-[#FAFAFA] dark:border-zinc-800 dark:bg-zinc-900">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-14 md:grid-cols-2 md:px-6 md:py-16">
        <div>
          <h2 className="text-2xl font-bold uppercase text-your-black dark:text-white md:text-3xl">
            Ready when you are
          </h2>
          <p className="mt-2 max-w-md text-your-ink dark:text-zinc-400">
            Order online, message us on WhatsApp, or visit Opposite Grand City — open {siteConfig.hoursLine2}.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href="/menu"
              className="rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white hover:bg-your-red-dark"
            >
              Order online
            </Link>
            <a
              href={wa}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-md bg-[#25D366] px-5 py-3 text-sm font-bold uppercase text-white"
            >
              <MessageCircle size={16} />
              WhatsApp
            </a>
            <Link
              href="/contact"
              className="rounded-md border border-gray-200 bg-white px-5 py-3 text-sm font-bold uppercase text-your-black dark:border-zinc-700 dark:bg-zinc-950 dark:text-white"
            >
              Contact & map
            </Link>
          </div>
        </div>
        <ul className="space-y-4 self-center text-sm text-your-ink dark:text-zinc-400">
          <li className="flex gap-3">
            <MapPin size={18} className="mt-0.5 shrink-0 text-your-orange" />
            <a href={siteConfig.mapsLink} target="_blank" rel="noopener noreferrer" className="hover:text-your-orange">
              {siteConfig.addressDisplay}
            </a>
          </li>
          <li className="flex gap-3">
            <Phone size={18} className="mt-0.5 shrink-0 text-your-orange" />
            <a href={`tel:${siteConfig.phoneE164}`} className="hover:text-your-orange">
              {siteConfig.phoneDisplay} · {siteConfig.phoneSecondary}
            </a>
          </li>
        </ul>
      </div>
    </section>
  );
}
