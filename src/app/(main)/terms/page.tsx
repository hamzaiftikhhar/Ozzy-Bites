import type { Metadata } from 'next';
import Link from 'next/link';
import { siteConfig } from '@/config/site';

export const metadata: Metadata = {
  title: 'Terms of Use',
  description: `Terms for ordering from ${siteConfig.businessName}.`,
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white pt-14 md:pt-[72px]">
      <article className="prose prose-neutral mx-auto max-w-3xl px-4 py-10 md:px-6">
        <h1 className="text-3xl font-bold text-your-black">Terms of Use</h1>
        <p className="text-sm text-your-ink">Last updated: September 2026</p>

        <div className="mt-8 space-y-6 text-sm leading-relaxed text-your-ink">
          <section>
            <h2 className="text-lg font-bold text-your-black">Orders</h2>
            <p>
              Online orders through {siteConfig.businessName} are requests to purchase food for
              delivery or dine-in in {siteConfig.areaServedCity}. Placing an order does not
              guarantee acceptance until we confirm (usually on WhatsApp or by phone). Prices,
              availability, and delivery coverage may change without notice.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">Payment</h2>
            <p>
              Payment is collected on delivery, at the counter, or as arranged when we confirm your
              order (Cash, JazzCash, or EasyPaisa). We do not charge cards online through this
              website.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">Delivery</h2>
            <p>
              Delivery times are estimates. Fees and free-delivery thresholds are shown at
              checkout. If we cannot deliver to your area, we will tell you when confirming the
              order.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">Allergies</h2>
            <p>
              Tell us about allergies in checkout. Kitchen staff will do their best, but we cannot
              guarantee a completely allergen-free environment.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">Contact</h2>
            <p>
              Questions? Call{' '}
              <a href={`tel:${siteConfig.phoneE164}`} className="text-your-orange">
                {siteConfig.phoneDisplay}
              </a>{' '}
              or email{' '}
              <a href={`mailto:${siteConfig.emailContact}`} className="text-your-orange">
                {siteConfig.emailContact}
              </a>
              .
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
