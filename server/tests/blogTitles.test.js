import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateBlogTitles, parseBlogTitlesResponse } from '../controllers/aiController.js';

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(payload) {
    this.body = payload;
    return this;
  }
});

test('parseBlogTitlesResponse parses fenced JSON, normalizes, and deduplicates titles', () => {
  const raw = `\`\`\`json
{
  "titles": [
    { "title": "  \\"Practical AI Workflows for Small Teams\\" ", "style": "Guide", "hook": "Speaks directly to lean engineering teams." },
    { "title": "practical ai workflows for small teams", "style": "Duplicate", "hook": "Should be removed." },
    { "title": "Why Async Reviews Speed Up Code Quality", "style": "Opinion", "hook": "Challenges a common default habit." }
  ]
}
\`\`\``;

  const result = parseBlogTitlesResponse(raw, 'SEO-Focused');
  assert.equal(result.length, 2);
  assert.deepEqual(result[0], {
    title: 'Practical AI Workflows for Small Teams',
    style: 'Guide',
    hook: 'Speaks directly to lean engineering teams.'
  });
  assert.deepEqual(result[1], {
    title: 'Why Async Reviews Speed Up Code Quality',
    style: 'Opinion',
    hook: 'Challenges a common default habit.'
  });
});

test('parseBlogTitlesResponse falls back cleanly to plain numbered lines', () => {
  const raw = `1. How to Measure Frontend Performance Properly
2. **A Practical Checklist for Accessible Forms**
- Stop Guessing About Caching Headers`;

  const result = parseBlogTitlesResponse(raw, 'How-To');
  assert.equal(result.length, 3);
  assert.equal(result[0].title, 'How to Measure Frontend Performance Properly');
  assert.equal(result[0].style, 'How-To');
  assert.equal(result[1].title, 'A Practical Checklist for Accessible Forms');
  assert.equal(result[2].title, 'Stop Guessing About Caching Headers');
});

test('generateBlogTitles rejects unauthenticated and empty keyword requests', async () => {
  const unauthRes = createResponse();
  await generateBlogTitles({ body: { keyword: 'React' } }, unauthRes);
  assert.equal(unauthRes.statusCode, 401);
  assert.equal(unauthRes.body.success, false);

  const missingKeywordRes = createResponse();
  await generateBlogTitles({ userId: 'user_test', body: { keyword: '   ' } }, missingKeywordRes);
  assert.equal(missingKeywordRes.statusCode, 400);
  assert.equal(missingKeywordRes.body.message, 'Please enter a keyword or topic.');
});
