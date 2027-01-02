const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const ROOM_PATH_REGEX = /^\/(?:codeflow|ai\/flowchart)\/([0-9a-f-]+)\/?$/i;

/**
 * Parses a full URL or relative Nexora room invite link into a safe internal route.
 * Accepts:
 * - https://example.com/codeflow/<uuid>?invite=<token>
 * - /codeflow/<uuid>?invite=<token>
 * - /ai/flowchart/<uuid>?invite=<token>
 */
export function parseInviteLink(rawInput) {
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { error: 'Paste a shared room invite link.' };
  }

  let parsed;
  try {
    parsed = trimmed.startsWith('/')
      ? new URL(trimmed, 'http://nexora.local')
      : new URL(trimmed);
  } catch {
    return { error: 'Invalid link format. Expected /codeflow/<id>?invite=<token>.' };
  }

  const match = parsed.pathname.match(ROOM_PATH_REGEX);
  if (!match) {
    return { error: 'Link must point to a Nexora /codeflow/<room-id> canvas.' };
  }

  const workflowId = match[1];
  if (!UUID_REGEX.test(workflowId)) {
    return { error: 'Room ID in this invite link is invalid.' };
  }

  const inviteToken = (parsed.searchParams.get('invite') || '').trim();
  if (!inviteToken) {
    return { error: 'Invite token is missing (?invite=...).' };
  }

  return {
    workflowId,
    inviteToken,
    targetPath: `/codeflow/${workflowId}?invite=${encodeURIComponent(inviteToken)}`
  };
}
