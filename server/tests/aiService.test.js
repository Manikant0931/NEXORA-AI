import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  classifyProviderError,
  generateValidatedWorkflow,
  shouldFallbackOnError,
  streamChatCompletion
} from '../services/aiService.js';

const mockProviders = [
  { name: 'gemini', model: 'gemini-3.5-flash-lite' },
  { name: 'openrouter', model: 'openai/gpt-4o-mini' },
  { name: 'openai', model: 'gpt-4o-mini' }
];

const validWorkflowJson = JSON.stringify({
  root: {
    id: 'workflow',
    label: 'Resilient AI Workflow',
    children: [
      {
        id: 'planning',
        label: 'Planning',
        color: '#ec4899',
        children: [
          {
            id: 'p1',
            label: 'Define Requirements',
            details: 'Document scope, goals, and key user stories.',
            tools: ['Notion'],
            features: ['Requirements spec'],
            databaseTables: [],
            apiEndpoints: [],
            testingTools: [],
            deploymentTools: []
          }
        ]
      }
    ]
  },
  techStack: {
    frontend: 'React',
    backend: 'Express',
    database: 'PostgreSQL',
    hosting: 'Vercel',
    aiTools: 'Gemini',
    devTools: 'Git'
  },
  techStackDetails: [
    {
      name: 'React',
      category: 'Frontend',
      whyToUse: 'Great ecosystem for interactive flows.',
      alternatives: ['Vue'],
      rating: 5
    }
  ],
  bashCommand: 'mkdir app && cd app'
});

const wrapResponse = (content) => ({
  choices: [{ message: { content } }]
});

test('classifyProviderError and shouldFallbackOnError handle retryable failures', () => {
  const err429 = Object.assign(new Error('Rate limit'), { status: 429 });
  const err503 = Object.assign(new Error('Service unavailable'), { status: 503 });
  const err401 = Object.assign(new Error('Invalid API key'), { status: 401 });
  const err400Key = Object.assign(new Error('API key not valid'), { status: 400 });
  const errTimeout = Object.assign(new Error('Timed out'), { name: 'AbortError', code: 'AI_TIMEOUT' });
  const errNetwork = Object.assign(new Error('Connection reset'), { code: 'ECONNRESET' });

  assert.equal(classifyProviderError(err429), '429');
  assert.equal(shouldFallbackOnError(err429), true);
  assert.equal(shouldFallbackOnError(err503), true);
  assert.equal(shouldFallbackOnError(err401), true);
  assert.equal(shouldFallbackOnError(err400Key), true);
  assert.equal(classifyProviderError(errTimeout), 'timeout');
  assert.equal(shouldFallbackOnError(errTimeout), true);
  assert.equal(classifyProviderError(errNetwork), 'network_error');
  assert.equal(shouldFallbackOnError(errNetwork), true);
});

test('succeeds on primary provider with zero retries', async () => {
  const result = await generateValidatedWorkflow('Build a task manager', {
    providers: mockProviders,
    callCompletion: async () => wrapResponse(validWorkflowJson)
  });

  assert.equal(result.success, true);
  assert.equal(result.meta.provider, 'gemini');
  assert.equal(result.meta.retries, 0);
  assert.equal(result.data.root.label, 'Resilient AI Workflow');
});

test('repairs malformed JSON on retry using targeted repair prompt', async () => {
  const calls = [];
  const result = await generateValidatedWorkflow('Build a task manager', {
    providers: mockProviders,
    maxRetries: 2,
    callCompletion: async (provider, params) => {
      calls.push({ provider: provider.name, messages: params.messages });
      if (calls.length === 1) {
        return wrapResponse('{ "root": { "id": "workflow", ');
      }
      return wrapResponse(validWorkflowJson);
    }
  });

  assert.equal(result.success, true);
  assert.equal(result.meta.provider, 'gemini');
  assert.equal(result.meta.retries, 1);
  assert.match(calls[1].messages[1].content, /Malformed JSON:/);
  assert.match(calls[1].messages[1].content, /Fix only the broken fields/i);
});

test('repairs Zod schema errors on retry using flattened error details', async () => {
  const calls = [];
  const invalidSchemaJson = JSON.stringify({
    root: {
      id: 'workflow',
      label: 'Bad Color Flow',
      children: [{ id: 'p1', label: 'Planning', color: 'pink', children: [] }]
    }
  });

  const result = await generateValidatedWorkflow('Build a task manager', {
    providers: mockProviders,
    maxRetries: 2,
    callCompletion: async (provider, params) => {
      calls.push({ provider: provider.name, messages: params.messages });
      if (calls.length === 1) return wrapResponse(invalidSchemaJson);
      return wrapResponse(validWorkflowJson);
    }
  });

  assert.equal(result.success, true);
  assert.equal(result.meta.provider, 'gemini');
  assert.equal(result.meta.retries, 1);
  assert.match(calls[1].messages[1].content, /schema_validation/);
  assert.match(calls[1].messages[1].content, /fieldErrors/);
});

test('falls back from Gemini (429) to OpenRouter (401) to OpenAI', async () => {
  const calledProviders = [];
  const result = await generateValidatedWorkflow('Build a CRM', {
    providers: mockProviders,
    callCompletion: async (provider) => {
      calledProviders.push(provider.name);
      if (provider.name === 'gemini') {
        throw Object.assign(new Error('Rate limit'), { status: 429 });
      }
      if (provider.name === 'openrouter') {
        throw Object.assign(new Error('Unauthorized'), { status: 401 });
      }
      return wrapResponse(validWorkflowJson);
    }
  });

  assert.equal(result.success, true);
  assert.deepEqual(calledProviders, ['gemini', 'openrouter', 'openai']);
  assert.equal(result.meta.provider, 'openai');
  assert.equal(result.meta.retries, 2);
});

test('falls back on request timeout via AbortController', async () => {
  const calledProviders = [];
  const result = await generateValidatedWorkflow('Build a notes app', {
    providers: mockProviders,
    timeoutMs: 30,
    callCompletion: async (provider, _params, signal) => {
      calledProviders.push(provider.name);
      if (provider.name === 'gemini') {
        return new Promise((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason), { once: true });
        });
      }
      return wrapResponse(validWorkflowJson);
    }
  });

  assert.equal(result.success, true);
  assert.deepEqual(calledProviders, ['gemini', 'openrouter']);
  assert.equal(result.meta.provider, 'openrouter');
});

test('falls back to next provider when primary exhausts repair retries', async () => {
  const calls = [];
  const result = await generateValidatedWorkflow('Build an e-commerce API', {
    providers: mockProviders,
    maxRetries: 2,
    callCompletion: async (provider) => {
      calls.push(provider.name);
      if (provider.name === 'gemini') {
        return wrapResponse('{"broken": true}');
      }
      return wrapResponse(validWorkflowJson);
    }
  });

  assert.equal(result.success, true);
  assert.deepEqual(calls, ['gemini', 'gemini', 'gemini', 'openrouter']);
  assert.equal(result.meta.provider, 'openrouter');
  assert.equal(result.meta.retries, 3);
});

test('returns 503 when all providers fail with outages or no keys configured', async () => {
  const outageResult = await generateValidatedWorkflow('Build a chat app', {
    providers: mockProviders,
    callCompletion: async () => {
      throw Object.assign(new Error('Upstream error'), { status: 503 });
    }
  });

  assert.equal(outageResult.success, false);
  assert.equal(outageResult.statusCode, 503);

  const noProvidersResult = await generateValidatedWorkflow('Build a chat app', {
    providers: []
  });

  assert.equal(noProvidersResult.success, false);
  assert.equal(noProvidersResult.statusCode, 503);
  assert.equal(noProvidersResult.meta.provider, 'none');
});

test('returns 422 when all retries and fallback providers fail validation', async () => {
  const result = await generateValidatedWorkflow('Build a chat app', {
    providers: mockProviders.slice(0, 2),
    maxRetries: 1,
    callCompletion: async () => wrapResponse('{"missingRoot": true}')
  });

  assert.equal(result.success, false);
  assert.equal(result.statusCode, 422);
  assert.equal(result.error, 'Invalid workflow structure generated by AI');
  assert.ok(result.details.fieldErrors.root?.length > 0);
  assert.equal(result.meta.retries, 3);
});

test('streamChatCompletion streams chunks and falls back before first chunk', async () => {
  const chunks = [];
  const called = [];

  const result = await streamChatCompletion([{ role: 'user', content: 'Hi' }], {
    providers: mockProviders.slice(0, 2),
    onChunk: (chunk) => chunks.push(chunk),
    createStream: async (provider) => {
      called.push(provider.name);
      if (provider.name === 'gemini') {
        throw Object.assign(new Error('Rate limit'), { status: 429 });
      }
      return (async function* () {
        yield { choices: [{ delta: { content: 'Hello ' } }] };
        yield { choices: [{ delta: { content: 'Nexora!' } }] };
      })();
    }
  });

  assert.deepEqual(called, ['gemini', 'openrouter']);
  assert.deepEqual(chunks, ['Hello ', 'Nexora!']);
  assert.equal(result.provider, 'openrouter');
  assert.equal(result.fullText, 'Hello Nexora!');
});

test('streamChatCompletion stops immediately when client aborts', async () => {
  const controller = new AbortController();
  const chunks = [];

  await assert.rejects(
    () =>
      streamChatCompletion([{ role: 'user', content: 'Explain SSE' }], {
        providers: mockProviders.slice(0, 2),
        signal: controller.signal,
        onChunk: (chunk) => {
          chunks.push(chunk);
          controller.abort();
        },
        createStream: async () =>
          (async function* () {
            yield { choices: [{ delta: { content: 'First ' } }] };
            yield { choices: [{ delta: { content: 'Second' } }] };
          })()
      }),
    (err) => err?.name === 'AbortError'
  );

  assert.deepEqual(chunks, ['First ']);
});
