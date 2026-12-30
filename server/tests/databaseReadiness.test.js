import assert from 'node:assert/strict';
import test from 'node:test';
import express from 'express';
import { upload } from '../middlewares/upload.js';

const restoreEnvironment = (originalValues) => {
  for (const [key, value] of Object.entries(originalValues)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
};

test('production database outage disables JSON helpers and readiness returns 503', async () => {
  const environmentKeys = ['NODE_ENV', 'DATABASE_URL', 'VERCEL'];
  const originalValues = Object.fromEntries(
    environmentKeys.map((key) => [key, process.env[key]])
  );
  const servers = [];

  process.env.NODE_ENV = 'production';
  process.env.DATABASE_URL = 'placeholder';
  process.env.VERCEL = '1';

  try {
    const [{ dbHelper, dbInitPromise }, { default: app, serverErrorHandler }] = await Promise.all([
      import('../services/dbHelper.js'),
      import('../server.js')
    ]);

    await dbInitPromise;
    await assert.rejects(dbHelper.blogs.getAll({}), (error) => (
      error.code === 'DATABASE_UNAVAILABLE' && error.status === 503
    ));

    const server = app.listen(0);
    servers.push(server);
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    const response = await fetch(`${baseUrl}/api/health/ready`);
    const blogsResponse = await fetch(`${baseUrl}/api/blogs`);

    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), {
      status: 'not_ready',
      database: 'disconnected'
    });
    assert.equal(blogsResponse.status, 503);
    assert.deepEqual(await blogsResponse.json(), {
      success: false,
      message: 'Persistent storage is unavailable; please try again later.'
    });

    const invalidNewsletterResponse = await fetch(`${baseUrl}/api/blogs/newsletter`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: { nested: true } })
    });
    assert.equal(invalidNewsletterResponse.status, 400);
    assert.deepEqual(await invalidNewsletterResponse.json(), {
      success: false,
      message: 'A valid email is required.'
    });

    const oversizedNewsletterResponse = await fetch(`${baseUrl}/api/blogs/newsletter`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: `${'a'.repeat(250)}@example.com` })
    });
    assert.equal(oversizedNewsletterResponse.status, 400);
    assert.deepEqual(await oversizedNewsletterResponse.json(), {
      success: false,
      message: 'A valid email is required.'
    });

    const newsletterResponse = await fetch(`${baseUrl}/api/blogs/newsletter`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'reader@example.com' })
    });
    assert.equal(newsletterResponse.status, 503);
    assert.deepEqual(await newsletterResponse.json(), {
      success: false,
      message: 'Persistent storage is unavailable; please try again later.'
    });

    const oversizedJsonResponse = await fetch(`${baseUrl}/api/blogs`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ payload: 'x'.repeat(4 * 1024 * 1024) })
    });
    assert.equal(oversizedJsonResponse.status, 413);
    assert.deepEqual(await oversizedJsonResponse.json(), {
      success: false,
      message: 'Request body must be under 4MB.'
    });

    const uploadApp = express();
    uploadApp.post('/upload', upload.single('file'), (req, res) => res.json({ success: true }));
    uploadApp.use(serverErrorHandler);
    const uploadServer = uploadApp.listen(0);
    servers.push(uploadServer);
    await new Promise((resolve) => uploadServer.once('listening', resolve));
    const uploadForm = new FormData();
    uploadForm.append(
      'file',
      new Blob([new Uint8Array(4 * 1024 * 1024 + 1)], { type: 'text/plain' }),
      'oversized.txt'
    );
    const uploadResponse = await fetch(`http://127.0.0.1:${uploadServer.address().port}/upload`, {
      method: 'POST',
      body: uploadForm
    });
    assert.equal(uploadResponse.status, 413);
    assert.deepEqual(await uploadResponse.json(), {
      success: false,
      message: 'File must be under 4MB'
    });
  } finally {
    for (const server of servers) {
      await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
      });
    }
    restoreEnvironment(originalValues);
  }
});
