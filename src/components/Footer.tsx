'use client';

import Link from 'next/link';
import { Facebook, Instagram, Mail, MapPin, Clock, Phone } from 'lucide-react';
import { siteConfig } from '@/config/site';

function TikTokIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .56.04.82.12v-3.4a6.22 6.22 0 0 0-.82-.05A6.33 6.33 0 0 0 3.11 15.2a6.33 6.33 0 0 0 6.33 6.33 6.33 6.33 0 0 0 6.33-6.33V9.21a8.16 8.16 0 0 0 4.76 1.52V7.28a4.85 4.85 0 0 1-.94-.59z" />
    </svg>
  );
}

const Footer = () => {
  const year = new Date().getFullYear();
  const tiktok = siteConfig.social.tiktok || 'https://www.tiktok.com/discover/ozzy-bites-krk';

  return (
    <footer className="border-t border-zinc-900 bg-black text-white">
      <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6 md:py-14">
        <div className="grid gap-10 md:grid-cols-12 md:gap-8">
          <div className="md:col-span-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ozzy-bites-logo.png" alt="Ozzy Bites" className="h-14 w-auto object-contain" />
            <p className="mt-3 text-sm text-white/65">Good Food, Good Mood</p>
            <nav className="mt-5 flex flex-wrap gap-x-4 gap-y-2 text-xs font-semibold uppercase tracking-wide text-white/55">
              <Link href="/menu" className="transition hover:text-white">
                Menu
              </Link>
              <Link href="/track" className="transition hover:text-white">
                Track
              </Link>
              <Link href="/contact" className="transition hover:text-white">
                Contact
              </Link>
              <Link href="/terms" className="transition hover:text-white">
                Terms
              </Link>
              <Link href="/privacy" className="transition hover:text-white">
                Privacy
              </Link>
              <Link href="/admin" className="transition hover:text-white">
                Admin
              </Link>
            </nav>
            <div className="mt-6 flex gap-2">
              <a
                href={siteConfig.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 transition hover:bg-your-orange"
                aria-label="Facebook"
              >
                <Facebook size={18} />
              </a>
              <a
                href={siteConfig.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 transition hover:bg-your-orange"
                aria-label="Instagram"
              >
                <Instagram size={18} />
              </a>
              <a
                href={tiktok}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 transition hover:bg-your-orange"
                aria-label="TikTok"
              >
                <TikTokIcon />
              </a>
            </div>
          </div>

          <div className="md:col-span-3">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-your-orange">Location</h3>
            <a
              href={siteConfig.mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex gap-2 text-sm leading-relaxed text-white/75 transition hover:text-white"
            >
              <MapPin size={16} className="mt-0.5 shrink-0 text-your-orange" />
              {siteConfig.addressDisplay}
            </a>
          </div>

          <div className="md:col-span-3">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-your-orange">Contact</h3>
            <ul className="space-y-2.5 text-sm text-white/75">
              <li className="flex gap-2">
                <Mail size={16} className="mt-0.5 shrink-0 text-your-orange" />
                <a href={`mailto:${siteConfig.emailContact}`} className="transition hover:text-white">
                  {siteConfig.emailContact}
                </a>
              </li>
              <li className="flex gap-2">
                <Phone size={16} className="mt-0.5 shrink-0 text-your-orange" />
                <a href={`tel:${siteConfig.phoneE164}`} className="transition hover:text-white">
                  {siteConfig.phoneDisplay}
                </a>
              </li>
              <li className="flex gap-2">
                <Phone size={16} className="mt-0.5 shrink-0 text-your-orange" />
                <a href="tel:+923338805556" className="transition hover:text-white">
                  {siteConfig.phoneSecondary}
                </a>
              </li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-your-orange">Hours</h3>
            <p className="mb-5 flex gap-2 text-sm text-white/75">
              <Clock size={16} className="mt-0.5 shrink-0 text-your-orange" />
              <span>
                {siteConfig.hoursLine1}
                <br />
                {siteConfig.hoursLine2}
              </span>
            </p>
            <Link
              href="/menu"
              className="inline-flex w-full items-center justify-center rounded-md bg-your-orange px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-white transition hover:bg-your-red-dark"
            >
              Order Now
            </Link>
          </div>
        </div>

        <div className="mt-10 border-t border-white/10 pt-5 text-center text-xs font-medium tracking-wide text-white/40">
          © {year} Ozzy Bites. All rights reserved.
        </div>
      </div>
    </footer>
  );
};

export default Footer;
