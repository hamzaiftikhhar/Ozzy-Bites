import { PosSubmissionError, type PosAdapter, type PosOrderPayload, type PosSubmissionResult } from './interface';

export type MockPosBehavior = 'success' | 'fail' | 'timeout' | 'reject';

/** Orders received by the mock POS, keyed by event id (lets tests assert de-duplication). */
export const mockPosReceived = new Map<string, PosOrderPayload>();

/**
 * Development/test POS. Behaviour is controlled by POS_MOCK_BEHAVIOR:
 *   success (default) | fail (retryable 5xx) | timeout (retryable) | reject (permanent 4xx).
 * Like a well-behaved POS it de-duplicates on event_id. Refused in production.
 */
export class MockPosAdapter implements PosAdapter {
  readonly name = 'mock';
  constructor(private readonly behavior: MockPosBehavior = 'success') {}

  async submitOrder(order: PosOrderPayload): Promise<PosSubmissionResult> {
    switch (this.behavior) {
      case 'fail':
        throw new PosSubmissionError('Mock POS responded 503', true);
      case 'timeout':
        throw new PosSubmissionError('POS request timed out', true);
      case 'reject':
        throw new PosSubmissionError('Mock POS responded 422', false);
      default:
        mockPosReceived.set(order.event_id, order);
        return { externalId: `MOCK-${order.order_number}` };
    }
  }
}
