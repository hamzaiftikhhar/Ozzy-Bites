import { motion } from 'framer-motion';
import { siteConfig } from '@/config/site';
import Link from 'next/link';
import KfcStripes from '@/components/KfcStripes';

const CustomerReviewsSection = () => {
  return (
    <section className="bg-white py-12 md:py-16">
      <div className="mx-auto max-w-[1200px] px-4 md:px-6">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="mb-8 text-center"
        >
          <KfcStripes className="mb-3" />
          <h2 className="font-display text-4xl font-extrabold uppercase tracking-tight text-your-black md:text-5xl">
            What fans say
          </h2>
        </motion.div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            {
              quote: 'The biryani hits every time. Crispy edges, bold spice — exactly what I wanted.',
              name: 'Jordan M.',
            },
            {
              quote: 'Fast pickup and the butter chicken was creamy perfection. Already planning round two.',
              name: 'Priya S.',
            },
            {
              quote: 'Wings + samosas for the table. Everyone fought over the last piece.',
              name: 'Chris L.',
            },
          ].map((r) => (
            <blockquote
              key={r.name}
              className="rounded-kfc border border-gray-100 bg-white p-5 shadow-sm"
            >
              <div className="mb-2 text-your-orange">★★★★★</div>
              <p className="mb-3 text-sm leading-relaxed text-[#3C4043]">&ldquo;{r.quote}&rdquo;</p>
              <footer className="font-display text-xs font-bold uppercase tracking-wide text-your-black">
                {r.name}
              </footer>
            </blockquote>
          ))}
        </div>

        <div className="mt-8 text-center">
          <Link
            href="/menu"
            className="inline-flex rounded-btn bg-your-orange px-8 py-3 font-display text-sm font-bold uppercase tracking-wide text-white hover:bg-your-red-dark"
          >
            Order Your Favorites · {siteConfig.businessName}
          </Link>
        </div>
      </div>
    </section>
  );
};

export default CustomerReviewsSection;
