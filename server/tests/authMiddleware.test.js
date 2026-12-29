import assert from 'node:assert/strict';
import test from 'node:test';
import { auth } from '../middlewares/auth.js';
import { requireBlogAuth } from '../middlewares/blogAuth.js';
import { requireAuthenticatedUser } from '../middlewares/requireAuthenticatedUser.js';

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

test('AI auth rejects requests without a Clerk user identity', async () => {
  const response = createResponse();
  await auth({}, response, () => assert.fail('Unauthenticated request must not continue.'));

  assert.equal(response.statusCode, 401);
  assert.equal(response.body.success, false);
});

test('blog auth rejects requests without a Clerk user identity', () => {
  const response = createResponse();
  requireBlogAuth({}, response, () => assert.fail('Unauthenticated request must not continue.'));

  assert.equal(response.statusCode, 401);
  assert.equal(response.body.success, false);
});

test('payment auth rejects requests without a Clerk user identity', () => {
  const response = createResponse();
  requireAuthenticatedUser({}, response, () => assert.fail('Unauthenticated request must not continue.'));

  assert.equal(response.statusCode, 401);
  assert.equal(response.body.success, false);
});
