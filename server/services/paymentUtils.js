import { createHmac, timingSafeEqual } from 'node:crypto';

const isValidHmac = (message, signature, secret) => {
  if (
    typeof signature !== 'string' ||
    !/^[a-f0-9]{64}$/i.test(signature) ||
    typeof secret !== 'string' ||
    !secret
  ) {
    return false;
  }

  const expected = createHmac('sha256', secret).update(message).digest();
  const received = Buffer.from(signature, 'hex');
  return expected.length === received.length && timingSafeEqual(expected, received);
};

export const verifyCheckoutSignature = (orderId, paymentId, signature, keySecret) =>
  isValidHmac(`${orderId}|${paymentId}`, signature, keySecret);

export const verifyWebhookSignature = (rawBody, signature, webhookSecret) =>
  isValidHmac(rawBody, signature, webhookSecret);

export const addOneCalendarMonth = (date) => {
  const result = new Date(date);
  if (Number.isNaN(result.getTime())) {
    throw new TypeError('A valid start date is required.');
  }

  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + 1);
  const lastDayOfMonth = new Date(Date.UTC(
    result.getUTCFullYear(),
    result.getUTCMonth() + 1,
    0
  )).getUTCDate();
  result.setUTCDate(Math.min(originalDay, lastDayOfMonth));
  return result;
};
