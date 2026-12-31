import assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import express from 'express';
import { test } from 'node:test';

// Prevent unit tests from writing telemetry rows into live Neon PostgreSQL
process.env.NODE_ENV = 'test';
import { createUserRateLimiter } from '../middlewares/rateLimiter.js';
import {
  createGetCreditsHandler,
  createRequireCredits
} from '../middlewares/creditsMiddleware.js';
import {
  createRazorpayCreditWebhookHandler,
  resolveCreditsToAdd
} from '../controllers/creditWebhookController.js';

const createMockResponse = () => ({
  statusCode: 200,
  headers: {},
  body: null,
  set(key, value) {
    this.headers[key] = value;
    return this;
  },
  setHeader(key, value) {
    this.headers[key] = value;
    return this;
  },
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  }
});

test('createUserRateLimiter enforces per-user limit and emits 429 + Retry-After', async (t) => {
  const app = express();
  const limiter = createUserRateLimiter({ limit: 2, windowMs: 60000 });
  const userA = `user-a-${randomUUID()}`;
  const userB = `user-b-${randomUUID()}`;

  app.use((req, _res, next) => {
    req.userId = req.get('x-test-user');
    next();
  });
  app.post('/heavy', limiter, (_req, res) => res.json({ success: true }));

  const server = app.listen(0);
  t.after(() => new Promise((resolve, reject) => {
    server.close((err) => (err ? reject(err) : resolve()));
  }));
  await new Promise((resolve) => server.once('listening', resolve));
  const url = `http://127.0.0.1:${server.address().port}/heavy`;

  // User A allowed twice, blocked on 3rd
  assert.equal((await fetch(url, { method: 'POST', headers: { 'x-test-user': userA } })).status, 200);
  assert.equal((await fetch(url, { method: 'POST', headers: { 'x-test-user': userA } })).status, 200);
  const blocked = await fetch(url, { method: 'POST', headers: { 'x-test-user': userA } });
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) >= 1);
  assert.deepEqual((await blocked.json()).error, 'Rate limit exceeded. Please try again shortly.');

  // User B has independent quota
  assert.equal((await fetch(url, { method: 'POST', headers: { 'x-test-user': userB } })).status, 200);
});

test('requireCredits auto-provisions, deducts atomically, sets header, and returns 402 at 0', async () => {
  const balances = new Map();
  const mockQuery = async (text, params) => {
    if (text.includes('INSERT INTO user_credits')) {
      const [userId, starter] = params;
      if (!balances.has(userId)) balances.set(userId, starter);
      return [];
    }
    if (text.includes('UPDATE user_credits')) {
      const [cost, userId] = params;
      const current = balances.get(userId) ?? 0;
      if (current < cost) return [];
      const next = current - cost;
      balances.set(userId, next);
      return [{ credits: next }];
    }
    if (text.includes('SELECT credits')) {
      return [{ credits: balances.get(params[0]), updated_at: '2027-01-01T00:00:00Z' }];
    }
    return [];
  };

  const middleware = createRequireCredits(6, { prepareDb: async () => {}, queryFn: mockQuery });
  const getCreditsHandler = createGetCreditsHandler({ prepareDb: async () => {}, queryFn: mockQuery });

  let nextCalled = false;
  const okRes = createMockResponse();
  await middleware({ userId: 'user_credit_test' }, okRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
  assert.equal(okRes.headers['X-Credits-Remaining'], '4');

  // Second deduction of 6 fails atomically (balance is 4)
  nextCalled = false;
  const insufficientRes = createMockResponse();
  await middleware({ userId: 'user_credit_test' }, insufficientRes, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(insufficientRes.statusCode, 402);
  assert.equal(insufficientRes.body.error, 'Insufficient credits');
  assert.equal(balances.get('user_credit_test'), 4);

  const balanceRes = createMockResponse();
  await getCreditsHandler({ userId: 'user_credit_test' }, balanceRes);
  assert.equal(balanceRes.statusCode, 200);
  assert.equal(balanceRes.body.credits, 4);
});

test('razorpay webhook verifies signature and processes duplicate payment_id only once', async () => {
  const secret = 'test_webhook_secret_only';
  const processed = new Set();
  const balances = new Map([['user_pay_test', 10]]);

  const handler = createRazorpayCreditWebhookHandler({
    prepareDb: async () => {},
    getWebhookSecret: () => secret,
    queryFn: async (text, params) => {
      assert.match(text, /ON CONFLICT \(payment_id\) DO NOTHING/);
      const [paymentId, userId, creditsToAdd] = params;
      if (processed.has(paymentId)) {
        return [{ processed_payment_id: null, new_balance: null }];
      }
      processed.add(paymentId);
      const next = (balances.get(userId) ?? 10) + creditsToAdd;
      balances.set(userId, next);
      return [{ processed_payment_id: paymentId, new_balance: next }];
    }
  });

  const payload = JSON.stringify({
    event: 'payment.captured',
    payload: {
      payment: {
        entity: {
          id: 'pay_test_12345',
          amount: 169900,
          notes: { userId: 'user_pay_test', credits: 50 }
        }
      }
    }
  });
  const rawBody = Buffer.from(payload, 'utf8');
  const validSig = createHmac('sha256', secret).update(rawBody).digest('hex');

  // Invalid signature -> 400
  const badSigRes = createMockResponse();
  await handler({ body: rawBody, headers: { 'x-razorpay-signature': '0'.repeat(64) } }, badSigRes);
  assert.equal(badSigRes.statusCode, 400);
  assert.equal(balances.get('user_pay_test'), 10);

  // First valid webhook -> 200 processed, credits become 60
  const firstRes = createMockResponse();
  await handler({ body: rawBody, headers: { 'x-razorpay-signature': validSig } }, firstRes);
  assert.equal(firstRes.statusCode, 200);
  assert.equal(firstRes.body.status, 'processed');
  assert.equal(firstRes.body.credits, 60);
  assert.equal(balances.get('user_pay_test'), 60);

  // Duplicate webhook -> 200 already_processed, credits stay 60
  const dupRes = createMockResponse();
  await handler({ body: rawBody, headers: { 'x-razorpay-signature': validSig } }, dupRes);
  assert.equal(dupRes.statusCode, 200);
  assert.equal(dupRes.body.status, 'already_processed');
  assert.equal(balances.get('user_pay_test'), 60);

  assert.equal(resolveCreditsToAdd({ notes: { planId: 'executive' } }), 100);
  assert.equal(resolveCreditsToAdd({ amount: 169900 }), 50);
  assert.equal(resolveCreditsToAdd({ notes: { credits: 25 } }), 25);
});
