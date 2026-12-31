import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  createDeleteWorkflowHandler,
  createGetWorkflowByIdHandler,
  createListWorkflowsHandler,
  createUpdateWorkflowHandler,
  deriveWorkflowTitle,
  isValidUuid,
  saveWorkflowRecord
} from '../controllers/workflowController.js';

const VALID_UUID = '11111111-2222-4333-8444-555555555555';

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

test('deriveWorkflowTitle prefers specific root label and falls back to prompt', () => {
  assert.equal(
    deriveWorkflowTitle({ root: { label: 'SaaS Billing Platform' } }, 'fallback prompt'),
    'SaaS Billing Platform'
  );
  assert.equal(
    deriveWorkflowTitle({ root: { label: 'workflow' } }, '  Build an API gateway  '),
    'Build an API gateway'
  );
  assert.equal(deriveWorkflowTitle({}, ''), 'Untitled Workflow');
});

test('isValidUuid accepts standard UUIDs and rejects malformed IDs', () => {
  assert.equal(isValidUuid(VALID_UUID), true);
  assert.equal(isValidUuid('not-a-uuid'), false);
  assert.equal(isValidUuid("1 OR 1=1"), false);
});

test('saveWorkflowRecord uses parameterized SQL and returns saved metadata', async () => {
  let captured = null;
  const record = await saveWorkflowRecord(
    {
      userId: 'user_abc',
      title: 'Test Plan',
      prompt: 'Build a chat app',
      workflowData: { root: { id: 'workflow', label: 'Test Plan', children: [] } },
      version: 1
    },
    async (text, params) => {
      captured = { text, params };
      return [
        {
          id: VALID_UUID,
          title: 'Test Plan',
          prompt: 'Build a chat app',
          version: 1,
          created_at: '2027-01-01T00:00:00.000Z',
          updated_at: '2027-01-01T00:00:00.000Z'
        }
      ];
    }
  );

  assert.match(captured.text, /INSERT INTO workflows/);
  assert.match(captured.text, /\$1, \$2, \$3, \$4::jsonb, \$5/);
  assert.deepEqual(captured.params[0], 'user_abc');
  assert.equal(record.id, VALID_UUID);
  assert.equal(record.version, 1);
});

test('listWorkflows enforces auth and queries scoped to req.userId', async () => {
  let captured = null;
  const handler = createListWorkflowsHandler({
    prepareDb: async () => {},
    queryFn: async (text, params) => {
      captured = { text, params };
      return [
        { id: VALID_UUID, title: 'My Flow', prompt: 'p', version: 1, updated_at: '2027-01-01T00:00:00Z' }
      ];
    }
  });

  const unauthRes = createResponse();
  await handler({ body: { userId: 'spoofed' } }, unauthRes);
  assert.equal(unauthRes.statusCode, 401);

  const authRes = createResponse();
  await handler({ userId: 'user_owner' }, authRes);
  assert.equal(authRes.statusCode, 200);
  assert.equal(authRes.body.success, true);
  assert.equal(authRes.body.workflows.length, 1);
  assert.match(captured.text, /WHERE user_id = \$1/);
  assert.match(captured.text, /ORDER BY updated_at DESC/);
  assert.deepEqual(captured.params, ['user_owner']);
});

test('getWorkflowById enforces UUID validation and strict user_id ownership (IDOR protection)', async () => {
  let captured = null;
  const handler = createGetWorkflowByIdHandler({
    prepareDb: async () => {},
    queryFn: async (text, params) => {
      captured = { text, params };
      // Only return row when both id and user_id match owner
      if (params[0] === VALID_UUID && params[1] === 'user_owner') {
        return [{ id: VALID_UUID, title: 'Owner Flow', workflow_data: { root: {} } }];
      }
      return [];
    }
  });

  const badUuidRes = createResponse();
  await handler({ userId: 'user_owner', params: { id: 'bad-id' } }, badUuidRes);
  assert.equal(badUuidRes.statusCode, 404);

  const otherUserRes = createResponse();
  await handler({ userId: 'user_attacker', params: { id: VALID_UUID } }, otherUserRes);
  assert.equal(otherUserRes.statusCode, 404);
  assert.match(captured.text, /WHERE id = \$1 AND user_id = \$2/);

  const ownerRes = createResponse();
  await handler({ userId: 'user_owner', params: { id: VALID_UUID } }, ownerRes);
  assert.equal(ownerRes.statusCode, 200);
  assert.equal(ownerRes.body.workflow.id, VALID_UUID);
});

test('deleteWorkflow enforces UUID validation and strict user_id ownership', async () => {
  const handler = createDeleteWorkflowHandler({
    prepareDb: async () => {},
    queryFn: async (_text, params) => {
      if (params[0] === VALID_UUID && params[1] === 'user_owner') {
        return [{ id: VALID_UUID }];
      }
      return [];
    }
  });

  const badUuidRes = createResponse();
  await handler({ userId: 'user_owner', params: { id: 'invalid' } }, badUuidRes);
  assert.equal(badUuidRes.statusCode, 404);

  const otherUserRes = createResponse();
  await handler({ userId: 'user_attacker', params: { id: VALID_UUID } }, otherUserRes);
  assert.equal(otherUserRes.statusCode, 404);

  const ownerRes = createResponse();
  await handler({ userId: 'user_owner', params: { id: VALID_UUID } }, ownerRes);
  assert.equal(ownerRes.statusCode, 200);
  assert.equal(ownerRes.body.success, true);
  assert.equal(ownerRes.body.id, VALID_UUID);
});

test('updateWorkflow validates payload with Zod, increments version, and enforces ownership', async () => {
  const validPayload = {
    root: {
      id: 'workflow',
      label: 'Updated SaaS Plan',
      children: [
        {
          id: 'planning',
          label: 'Planning',
          color: '#ec4899',
          children: [
            {
              id: 'p1',
              label: 'Updated Scope',
              details: 'Updated description for scope node.',
              tools: ['Notion'],
              features: ['Multi-tenancy']
            }
          ]
        }
      ]
    }
  };

  let captured = null;
  const handler = createUpdateWorkflowHandler({
    prepareDb: async () => {},
    queryFn: async (text, params) => {
      captured = { text, params };
      if (params[2] === VALID_UUID && params[3] === 'user_owner') {
        return [
          {
            id: VALID_UUID,
            title: params[1],
            version: 2,
            updated_at: '2027-01-01T01:00:00.000Z',
            workflow_data: JSON.parse(params[0])
          }
        ];
      }
      return [];
    }
  });

  const unauthRes = createResponse();
  await handler({ params: { id: VALID_UUID }, body: { workflow_data: validPayload } }, unauthRes);
  assert.equal(unauthRes.statusCode, 401);

  const invalidDataRes = createResponse();
  await handler(
    { userId: 'user_owner', params: { id: VALID_UUID }, body: { workflow_data: { broken: true } } },
    invalidDataRes
  );
  assert.equal(invalidDataRes.statusCode, 422);
  assert.ok(invalidDataRes.body.details?.fieldErrors?.root?.length > 0);

  const attackerRes = createResponse();
  await handler(
    { userId: 'user_attacker', params: { id: VALID_UUID }, body: { workflow_data: validPayload } },
    attackerRes
  );
  assert.equal(attackerRes.statusCode, 404);

  const ownerRes = createResponse();
  await handler(
    { userId: 'user_owner', params: { id: VALID_UUID }, body: { workflow_data: validPayload } },
    ownerRes
  );
  assert.equal(ownerRes.statusCode, 200);
  assert.equal(ownerRes.body.success, true);
  assert.equal(ownerRes.body.workflow.version, 2);
  assert.equal(ownerRes.body.workflow.title, 'Updated SaaS Plan');
  assert.match(captured.text, /version = version \+ 1/);
  assert.match(captured.text, /WHERE id = \$3 AND user_id = \$4/);
});
