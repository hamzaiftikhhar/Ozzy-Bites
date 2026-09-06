/**
 * Site-wide copy and links — Ozzy Bites KRK
 */

function env(key: string, fallback: string): string {
  const v = process.env[key];
  return typeof v === 'string' && v.trim() !== '' ? v.trim() : fallback;
}

export const SITE_URL = env('NEXT_PUBLIC_SITE_URL', 'http://localhost:3000').replace(/\/$/, '');

export const siteConfig = {
  businessName: env('NEXT_PUBLIC_BUSINESS_NAME', 'Ozzy Bites'),
  brandWordPrimary: env('NEXT_PUBLIC_BRAND_WORD_PRIMARY', 'Ozzy'),
  brandWordSecondary: env('NEXT_PUBLIC_BRAND_WORD_SECONDARY', 'Bites'),
  titleSuffix: env('NEXT_PUBLIC_TITLE_SUFFIX', 'Good Food, Good Mood'),
  description: env(
    'NEXT_PUBLIC_SITE_DESCRIPTION',
    'Bold flavors, fresh bites — burgers, pizza, platters and more in Kot Radha Kishan.',
  ),
  keywords: env(
    'NEXT_PUBLIC_SITE_KEYWORDS',
    'Ozzy Bites, Kot Radha Kishan, pizza, burger, platter, fried chicken',
  ).split(',').map((s) => s.trim()).filter(Boolean),
  phoneE164: env('NEXT_PUBLIC_PHONE_E164', '+923008805556'),
  phoneDisplay: env('NEXT_PUBLIC_PHONE_DISPLAY', '0300 880 5556'),
  phoneSecondary: env('NEXT_PUBLIC_PHONE_SECONDARY', '0333 880 5556'),
  whatsappDigits: env('NEXT_PUBLIC_WHATSAPP_DIGITS', '923008805556'),
  emailContact: env('NEXT_PUBLIC_EMAIL_CONTACT', 'ozzybitekrk@gmail.com'),
  orderUrl: env('NEXT_PUBLIC_ORDER_URL', '#'),
  doordashUrl: env('NEXT_PUBLIC_DOORDASH_URL', '#'),
  grubhubUrl: env('NEXT_PUBLIC_GRUBHUB_URL', '#'),
  ubereatsUrl: env('NEXT_PUBLIC_UBEREATS_URL', '#'),
  addressLine: env('NEXT_PUBLIC_ADDRESS_LINE', 'Opposite Grand City'),
  addressCity: env('NEXT_PUBLIC_ADDRESS_CITY', 'Kot Radha Kishan'),
  addressRegion: env('NEXT_PUBLIC_ADDRESS_REGION', 'Punjab'),
  addressStateName: env('NEXT_PUBLIC_ADDRESS_STATE_NAME', 'Punjab'),
  addressPostal: env('NEXT_PUBLIC_ADDRESS_POSTAL', ''),
  addressCountry: env('NEXT_PUBLIC_ADDRESS_COUNTRY', 'PK'),
  addressDisplay: env(
    'NEXT_PUBLIC_ADDRESS_DISPLAY',
    'Opposite Grand City Kot Radha Kishan',
  ),
  mapsLink: env('NEXT_PUBLIC_MAPS_URL', 'https://maps.google.com/?q=Opposite+Grand+City+Kot+Radha+Kishan'),
  mapsEmbedUrl: env('NEXT_PUBLIC_MAPS_EMBED_URL', ''),
  latitude: parseFloat(env('NEXT_PUBLIC_GEO_LAT', '31.1704')),
  longitude: parseFloat(env('NEXT_PUBLIC_GEO_LNG', '74.45')),
  geoRegionMeta: env('NEXT_PUBLIC_GEO_REGION_META', 'PK-PB'),
  geoPlacename: env('NEXT_PUBLIC_GEO_PLACENAME', 'Kot Radha Kishan'),
  areaServedCity: env('NEXT_PUBLIC_AREA_SERVED_CITY', 'Kot Radha Kishan'),
  areaServedMetro: env('NEXT_PUBLIC_AREA_SERVED_METRO', 'Kasur District'),
  openingHoursSchema: env('NEXT_PUBLIC_OPENING_HOURS_SCHEMA', 'Mo-Su 10:00-02:00'),
  hoursLine1: env('NEXT_PUBLIC_HOURS_LINE1', 'Monday – Sunday'),
  hoursLine2: env('NEXT_PUBLIC_HOURS_LINE2', '10am – 2am'),
  servesCuisine: env('NEXT_PUBLIC_SERVES_CUISINE', 'Burgers, Pizza, Fried Chicken, Fast Food')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  paymentAccepted: env('NEXT_PUBLIC_PAYMENT_METHODS', 'Cash, JazzCash, EasyPaisa, Card')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  social: {
    instagram: env('NEXT_PUBLIC_SOCIAL_INSTAGRAM', 'https://www.instagram.com/ozzybiteskrk/'),
    facebook: env('NEXT_PUBLIC_SOCIAL_FACEBOOK', 'https://www.facebook.com/people/OzzyBitekrk/61585729148274/'),
    x: env('NEXT_PUBLIC_SOCIAL_X', ''),
    tiktok: env('NEXT_PUBLIC_SOCIAL_TIKTOK', 'https://www.tiktok.com/discover/ozzy-bites-krk'),
    youtube: env('NEXT_PUBLIC_SOCIAL_YOUTUBE', ''),
  },
  twitterCreator: env('NEXT_PUBLIC_TWITTER_CREATOR', '@ozzybiteskrk'),
  themeColor: env('NEXT_PUBLIC_THEME_COLOR', '#E4002B'),
  schemaRatingValue: process.env.NEXT_PUBLIC_SCHEMA_RATING_VALUE?.trim(),
  schemaReviewCount: process.env.NEXT_PUBLIC_SCHEMA_REVIEW_COUNT?.trim(),
};

export const sameAsSocial = [
  siteConfig.social.facebook,
  siteConfig.social.instagram,
  siteConfig.social.tiktok,
].filter(Boolean);

export function getMapsEmbedSrc(): string {
  if (siteConfig.mapsEmbedUrl) return siteConfig.mapsEmbedUrl;
  return `https://www.google.com/maps?q=${encodeURIComponent(siteConfig.addressDisplay)}&output=embed`;
}
