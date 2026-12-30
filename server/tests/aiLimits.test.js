import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { test } from 'node:test';
import { aiRateLimiter } from '../middlewares/aiRateLimit.js';
import { consumeAiUsage } from '../middlewares/aiUsage.js';

const createResponse = () => ({
  statusCode: null,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  }
});

test('free AI usage increments once and rejects requests at the shared limit', async () => {
  const updates = [];
  const updateMetadata = async (...args) => {
    updates.push(args);
    return {};
  };

  const req = { userId: 'user_test', plan: 'free', free_usage: 9 };
  const success = createResponse();

  assert.equal(await consumeAiUsage(req, success, updateMetadata), true);
  assert.equal(req.free_usage, 10);
  assert.deepEqual(updates[0], [
    'user_test',
    { privateMetadata: { free_usage: 10 } }
  ]);

  const limited = createResponse();
  assert.equal(await consumeAiUsage(req, limited, updateMetadata), false);
  assert.equal(limited.statusCode, 429);
  assert.equal(limited.body.message, 'AI limit reached (10 free generations / day). Upgrade to continue.');
  assert.equal(updates.length, 1);
});

test('AI rate limiter allows 30 requests per user and rejects the next', async (t) => {
  const app = express();
  const userId = `rate-limit-${randomUUID()}`;
  app.use((req, _res, next) => {
    req.userId = userId;
    next();
  });
  app.get('/', aiRateLimiter, (_req, res) => res.json({ success: true }));

  const server = app.listen(0);
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  await new Promise((resolve) => server.once('listening', resolve));

  const url = `http://127.0.0.1:${server.address().port}/`;
  for (let requestNumber = 0; requestNumber < 30; requestNumber += 1) {
    const response = await fetch(url);
    assert.equal(response.status, 200);
  }

  const limited = await fetch(url);
  assert.equal(limited.status, 429);
  assert.deepEqual(await limited.json(), {
    success: false,
    message: 'Too many requests, please try again later.'
  });
});
