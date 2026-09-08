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
    <footer className="bg-black text-white">
      <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ozzy-bites-logo.png" alt="Ozzy Bites" className="h-16 w-auto object-contain" />
            <p className="mt-3 text-sm text-white/70">Good Food, Good Mood</p>
            <nav className="mt-4 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold uppercase tracking-wide text-white/60">
              <Link href="/menu" className="hover:text-white">
                Menu
              </Link>
              <Link href="/track" className="hover:text-white">
                Track
              </Link>
              <Link href="/contact" className="hover:text-white">
                Contact
              </Link>
              <Link href="/terms" className="hover:text-white">
                Terms
              </Link>
              <Link href="/privacy" className="hover:text-white">
                Privacy
              </Link>
            </nav>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-your-orange">Location</h3>
            <a
              href={siteConfig.mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex gap-2 text-sm text-white/80 hover:text-white"
            >
              <MapPin size={16} className="mt-0.5 shrink-0 text-your-orange" />
              {siteConfig.addressDisplay}
            </a>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-your-orange">Contact Us</h3>
            <ul className="space-y-2 text-sm text-white/80">
              <li className="flex gap-2">
                <Mail size={16} className="mt-0.5 shrink-0 text-your-orange" />
                <a href={`mailto:${siteConfig.emailContact}`} className="hover:text-white">
                  {siteConfig.emailContact}
                </a>
              </li>
              <li className="flex gap-2">
                <Phone size={16} className="mt-0.5 shrink-0 text-your-orange" />
                <a href={`tel:${siteConfig.phoneE164}`} className="hover:text-white">
                  {siteConfig.phoneDisplay}
                </a>
              </li>
              <li className="flex gap-2">
                <Phone size={16} className="mt-0.5 shrink-0 text-your-orange" />
                <a href="tel:+923338805556" className="hover:text-white">
                  {siteConfig.phoneSecondary}
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-your-orange">Hours</h3>
            <p className="mb-4 flex gap-2 text-sm text-white/80">
              <Clock size={16} className="mt-0.5 shrink-0 text-your-orange" />
              <span>
                {siteConfig.hoursLine1}
                <br />
                {siteConfig.hoursLine2}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <a
                href={siteConfig.social.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 hover:bg-your-orange"
                aria-label="Facebook"
              >
                <Facebook size={18} />
              </a>
              <a
                href={siteConfig.social.instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 hover:bg-your-orange"
                aria-label="Instagram"
              >
                <Instagram size={18} />
              </a>
              <a
                href={tiktok}
                target="_blank"
                rel="noopener noreferrer"
                className="flex h-10 w-10 items-center justify-center rounded-md bg-white/10 hover:bg-your-orange"
                aria-label="TikTok"
              >
                <TikTokIcon />
              </a>
              <Link
                href="/track"
                className="inline-flex items-center rounded-md border border-white/20 px-3 text-xs font-bold uppercase tracking-wide text-white hover:border-your-orange"
              >
                Track
              </Link>
              <Link
                href="/menu"
                className="inline-flex items-center rounded-md bg-your-orange px-4 text-xs font-bold uppercase tracking-wide text-white hover:bg-your-red-dark"
              >
                Order Now
              </Link>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-5 text-center text-sm font-semibold uppercase tracking-wide text-white/50">
          Copyright {year} Ozzy Bites. All rights reserved
        </div>
      </div>
    </footer>
  );
};

export default Footer;
