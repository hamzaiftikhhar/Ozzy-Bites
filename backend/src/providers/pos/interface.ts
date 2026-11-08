/**
 * Provider-neutral POS contract. A real POS integration implements PosAdapter;
 * nothing here assumes a specific vendor's API.
 */
export interface PosOrderPayload {
  event_id: string; // stable per outbox event — use as the POS idempotency key
  event_type: 'order.created';
  order_id: string;
  order_number: string;
  created_at: string; // ISO 8601
  store_name: string;
  fulfillment_type: 'delivery' | 'pickup' | 'dine_in';
  payment: { method: string; status: 'unpaid' | 'paid' | 'refunded' };
  currency: string;
  amounts: { subtotal_minor: number; tax_minor: number; delivery_fee_minor: number; total_minor: number };
  customer: { name: string | null; phone_number: string | null };
  delivery_address: Record<string, string | null> | null;
  notes: string | null;
  allergy_notes: string | null;
  items: {
    menu_item_id: number;
    name: string;
    quantity: number;
    unit_price_minor: number;
    line_total_minor: number;
    options: { group: string; name: string; price_delta_minor: number }[];
  }[];
}

export interface PosSubmissionResult {
  /** External order id returned by the POS, if any. Never fabricated. */
  externalId: string | null;
}

export type PosOrderStatus = { status: string; raw?: unknown };

export interface PosAdapter {
  readonly name: string;
  submitOrder(order: PosOrderPayload): Promise<PosSubmissionResult>;
  getOrderStatus?(externalId: string): Promise<PosOrderStatus>;
}

/** retryable=false means retrying cannot help (e.g. 4xx validation error from the POS). */
export class PosSubmissionError extends Error {
  constructor(
    message: string,
    public readonly retryable: boolean,
  ) {
    super(message);
    this.name = 'PosSubmissionError';
  }
}
