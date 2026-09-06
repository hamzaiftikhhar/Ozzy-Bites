import { Open_Sans } from 'next/font/google';

/** Simple, standard restaurant / QSR typeface */
export const openSans = Open_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700'],
  display: 'swap',
});

export const display = openSans;
