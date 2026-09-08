import type { Metadata } from 'next';
import ContactClient from './ContactClient';

export const metadata: Metadata = {
  title: 'Contact',
  description:
    'Visit Ozzy Bites in Kot Radha Kishan — hours, phone, WhatsApp, and location opposite Grand City.',
};

export default function ContactPage() {
  return <ContactClient />;
}
