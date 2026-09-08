'use client';

import Link from 'next/link';
import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { siteConfig, getMapsEmbedSrc } from '@/config/site';

export default function ContactClient() {
  const wa = `https://wa.me/${siteConfig.whatsappDigits}?text=${encodeURIComponent(
    `Hi ${siteConfig.businessName}! I'd like to place an order.`,
  )}`;

  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <div className="mx-auto max-w-5xl px-4 py-10 md:px-6">
        <h1 className="text-3xl font-bold text-your-black md:text-4xl">Contact</h1>
        <p className="mt-2 max-w-xl text-your-ink">
          Opposite Grand City, Kot Radha Kishan. Call, WhatsApp, or order online — we&apos;re open
          late.
        </p>

        <div className="mt-8 grid gap-8 lg:grid-cols-2">
          <div className="space-y-5">
            <a
              href={siteConfig.mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex gap-3 rounded-xl border border-gray-100 p-4 hover:border-your-orange"
            >
              <MapPin className="mt-0.5 shrink-0 text-your-orange" size={20} />
              <div>
                <p className="font-bold text-your-black">Visit us</p>
                <p className="text-sm text-your-ink">{siteConfig.addressDisplay}</p>
              </div>
            </a>

            <div className="flex gap-3 rounded-xl border border-gray-100 p-4">
              <Clock className="mt-0.5 shrink-0 text-your-orange" size={20} />
              <div>
                <p className="font-bold text-your-black">Hours</p>
                <p className="text-sm text-your-ink">
                  {siteConfig.hoursLine1}
                  <br />
                  {siteConfig.hoursLine2}
                </p>
              </div>
            </div>

            <a
              href={`tel:${siteConfig.phoneE164}`}
              className="flex gap-3 rounded-xl border border-gray-100 p-4 hover:border-your-orange"
            >
              <Phone className="mt-0.5 shrink-0 text-your-orange" size={20} />
              <div>
                <p className="font-bold text-your-black">Phone</p>
                <p className="text-sm text-your-ink">{siteConfig.phoneDisplay}</p>
                <p className="text-sm text-your-ink">{siteConfig.phoneSecondary}</p>
              </div>
            </a>

            <a
              href={`mailto:${siteConfig.emailContact}`}
              className="flex gap-3 rounded-xl border border-gray-100 p-4 hover:border-your-orange"
            >
              <Mail className="mt-0.5 shrink-0 text-your-orange" size={20} />
              <div>
                <p className="font-bold text-your-black">Email</p>
                <p className="text-sm text-your-ink">{siteConfig.emailContact}</p>
              </div>
            </a>

            <div className="flex flex-wrap gap-3 pt-2">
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
                href="/menu"
                className="inline-flex items-center rounded-md bg-your-orange px-5 py-3 text-sm font-bold uppercase text-white"
              >
                Order online
              </Link>
            </div>
          </div>

          <div className="overflow-hidden rounded-xl border border-gray-100 bg-gray-50">
            <iframe
              title="Ozzy Bites location"
              src={getMapsEmbedSrc()}
              className="h-[320px] w-full border-0 md:h-full md:min-h-[420px]"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          </div>
        </div>
      </div>
    </div>
  );
}
