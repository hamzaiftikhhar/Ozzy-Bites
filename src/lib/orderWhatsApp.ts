import { siteConfig } from '@/config/site';
import type { PlacedOrder } from '@/context/OrderContext';

const PAYMENT_LABEL: Record<PlacedOrder['payment'], string> = {
  cash: 'Cash',
  jazzcash: 'JazzCash',
  easypaisa: 'EasyPaisa',
  card: 'Card',
};

export function formatOrderMessage(order: PlacedOrder): string {
  const lines: string[] = [
    `*New order — ${siteConfig.businessName}*`,
    `Order ID: *${order.id}*`,
    `Type: ${order.fulfillment === 'delivery' ? 'Delivery' : 'Dine In'}`,
    '',
    '*Items*',
  ];

  for (const item of order.items) {
    lines.push(`• ${item.quantity}× ${item.name} — Rs. ${(item.price * item.quantity).toFixed(0)}`);
  }

  lines.push(
    '',
    `Subtotal: Rs. ${order.subtotal.toFixed(0)}`,
    `Delivery: ${order.deliveryFee === 0 ? 'FREE' : `Rs. ${order.deliveryFee}`}`,
    `*Total: Rs. ${order.total.toFixed(0)}*`,
    `Payment: ${PAYMENT_LABEL[order.payment] || order.payment}`,
    '',
    '*Customer*',
    `Name: ${order.customer.name}`,
    `Phone: ${order.customer.phone}`,
  );

  if (order.customer.email) lines.push(`Email: ${order.customer.email}`);
  if (order.fulfillment === 'delivery') {
    if (order.customer.area) lines.push(`Area: ${order.customer.area}`);
    lines.push(`Address: ${order.customer.address}`);
  }
  if (order.customer.allergies) lines.push(`Allergies: ${order.customer.allergies}`);
  if (order.customer.notes) lines.push(`Notes: ${order.customer.notes}`);

  lines.push('', 'Please confirm. Thanks!');
  return lines.join('\n');
}

export function getOrderWhatsAppUrl(order: PlacedOrder): string {
  const text = encodeURIComponent(formatOrderMessage(order));
  return `https://wa.me/${siteConfig.whatsappDigits}?text=${text}`;
}

export function openOrderWhatsApp(order: PlacedOrder) {
  const url = getOrderWhatsAppUrl(order);
  window.open(url, '_blank', 'noopener,noreferrer');
}
