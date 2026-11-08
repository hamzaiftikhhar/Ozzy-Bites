import { siteConfig } from '@/config/site';
import { PAYMENT_LABELS } from '@/config/ordering';
import { formatMoney, type ApiOrder } from '@/lib/api';

const FULFILLMENT: Record<ApiOrder['fulfillment_type'], string> = {
  delivery: 'Delivery',
  pickup: 'Pickup',
  dine_in: 'Dine In',
};

/** WhatsApp message to the kitchen, built only from the server-confirmed order. */
export function formatOrderMessage(order: ApiOrder, scale = 2): string {
  const lines: string[] = [
    `*New order — ${siteConfig.businessName}*`,
    `Order ID: *${order.order_number}*`,
    `Type: ${FULFILLMENT[order.fulfillment_type]}`,
    '',
    '*Items*',
  ];
  for (const item of order.items) {
    lines.push(`• ${item.quantity}× ${item.name} — ${formatMoney(item.line_total_minor, scale)}`);
  }
  lines.push(
    '',
    `Subtotal: ${formatMoney(order.subtotal_minor, scale)}`,
    ...(order.fulfillment_type === 'delivery'
      ? [`Delivery: ${order.delivery_fee_minor === 0 ? 'FREE' : formatMoney(order.delivery_fee_minor, scale)}`]
      : []),
    ...(order.tax_minor > 0 ? [`Tax: ${formatMoney(order.tax_minor, scale)}`] : []),
    `*Total: ${formatMoney(order.total_minor, scale)}*`,
    `Payment: ${PAYMENT_LABELS[order.payment_method] ?? order.payment_method} (unpaid)`,
    '',
    '*Customer*',
    `Name: ${order.customer.name ?? ''}`,
    `Phone: ${order.customer.phone_number ?? ''}`,
  );
  const a = order.delivery_address;
  if (order.fulfillment_type === 'delivery' && a) {
    if (a.area) lines.push(`Area: ${a.area}`);
    lines.push(`Address: ${[a.address_line_1, a.address_line_2, a.city].filter(Boolean).join(', ')}`);
    if (a.delivery_instructions) lines.push(`Instructions: ${a.delivery_instructions}`);
  }
  if (order.allergy_notes) lines.push(`Allergies: ${order.allergy_notes}`);
  if (order.notes) lines.push(`Notes: ${order.notes}`);
  lines.push('', 'Please confirm. Thanks!');
  return lines.join('\n');
}

export function getOrderWhatsAppUrl(order: ApiOrder): string {
  return `https://wa.me/${siteConfig.whatsappDigits}?text=${encodeURIComponent(formatOrderMessage(order))}`;
}

export function openOrderWhatsApp(order: ApiOrder) {
  window.open(getOrderWhatsAppUrl(order), '_blank', 'noopener,noreferrer');
}
