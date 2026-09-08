import type { Metadata } from 'next';
import Link from 'next/link';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description: `How ${siteConfig.businessName} handles your order information.`,
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <article className="prose prose-neutral mx-auto max-w-3xl px-4 py-10 md:px-6">
        <h1 className="text-3xl font-bold text-your-black">Privacy Policy</h1>
        <p className="text-sm text-your-ink">Last updated: September 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-your-ink">
          <section>
            <h2 className="text-lg font-bold text-your-black">What we collect</h2>
            <p>
              When you order, we ask for your name, phone number, optional email, delivery address,
              allergies, and order notes so we can fulfill your order and contact you.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">Where it is stored</h2>
            <p>
              Order history, cart, and saved details are stored in your browser (localStorage) on
              this device. When you send an order on WhatsApp, that message is shared with our
              restaurant number so we can prepare your food.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">How we use it</h2>
            <p>
              We use your details only to confirm orders, deliver food, and respond to questions. We
              do not sell your personal information.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">Clearing data</h2>
            <p>
              You can clear site data in your browser settings to remove saved cart, customer
              details, and order history on this device.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">Contact</h2>
            <p>
              Privacy questions:{' '}
              <a href={`mailto:${siteConfig.emailContact}`} className="text-your-orange">
                {siteConfig.emailContact}
              </a>
            </p>
          </section>
        </div>

        <p className="mt-10">
          <Link href="/" className="text-sm font-bold uppercase text-your-orange">
            ← Back home
          </Link>
        </p>
      </article>
    </div>
  );
}
