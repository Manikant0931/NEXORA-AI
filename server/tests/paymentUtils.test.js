import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import {
  addOneCalendarMonth,
  verifyCheckoutSignature,
  verifyWebhookSignature
} from '../services/paymentUtils.js';

const sign = (message, secret) =>
  createHmac('sha256', secret).update(message).digest('hex');

test('checkout signature must match the order and payment identifiers', () => {
  const secret = 'test-key-secret';
  const signature = sign('order_123|pay_456', secret);

  assert.equal(verifyCheckoutSignature('order_123', 'pay_456', signature, secret), true);
  assert.equal(verifyCheckoutSignature('order_123', 'pay_other', signature, secret), false);
  assert.equal(verifyCheckoutSignature('order_123', 'pay_456', 'invalid', secret), false);
});

test('webhook signature verifies the exact raw request body', () => {
  const secret = 'test-webhook-secret';
  const body = Buffer.from('{"event":"payment.captured"}');

  assert.equal(verifyWebhookSignature(body, sign(body, secret), secret), true);
  assert.equal(verifyWebhookSignature(Buffer.from(`${body} `), sign(body, secret), secret), false);
});

test('one calendar month clamps to the last day of the following month', () => {
  assert.equal(
    addOneCalendarMonth(new Date('2025-01-31T12:00:00.000Z')).toISOString(),
    '2025-02-28T12:00:00.000Z'
  );
  assert.equal(
    addOneCalendarMonth(new Date('2024-01-31T12:00:00.000Z')).toISOString(),
    '2024-02-29T12:00:00.000Z'
  );
});
