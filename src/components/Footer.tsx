'use client';

import Link from 'next/link';
import { Facebook, Instagram, Mail, MapPin, Clock, Phone } from 'lucide-react';
import { siteConfig } from '@/config/site';

const Footer = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-black text-white">
      <div className="mx-auto max-w-[1200px] px-4 py-12 md:px-6">
        <div className="grid gap-10 md:grid-cols-4">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/ozzy-bites-logo.png" alt="Ozzy Bites" className="h-16 w-auto object-contain" />
            <p className="mt-3 text-sm text-white/70">Good Food, Good Mood</p>
          </div>

          <div>
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-your-orange">
              Location
            </h3>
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
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-your-orange">
              Contact Us
            </h3>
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
            <h3 className="mb-3 text-sm font-bold uppercase tracking-wider text-your-orange">
              Hours
            </h3>
            <p className="mb-4 flex gap-2 text-sm text-white/80">
              <Clock size={16} className="mt-0.5 shrink-0 text-your-orange" />
              <span>
                {siteConfig.hoursLine1}
                <br />
                {siteConfig.hoursLine2}
              </span>
            </p>
            <div className="flex gap-2">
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
