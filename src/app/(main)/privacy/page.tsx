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
              Your account is verified with a one-time code sent on WhatsApp. After sign-in, your
              profile, saved addresses, and order history are stored securely on our ordering
              servers. Your cart and favorites stay in this browser until you place an order. We may
              also share order details with our kitchen team (including via WhatsApp) so we can
              prepare and deliver your food.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">How we use it</h2>
            <p>
              We use your details only to confirm orders, deliver food, verify your phone number,
              and respond to questions. We do not sell your personal information.
            </p>
          </section>
          <section>
            <h2 className="text-lg font-bold text-your-black">Your choices</h2>
            <p>
              Sign in to My Account to update your details, manage addresses, or delete your
              account. You can also clear this browser’s cart and favorites in your browser
              settings.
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
