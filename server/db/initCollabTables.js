import path from "node:path";
import { fileURLToPath } from "node:url";
import sql from "../configs/db.js";

/**
 * Idempotently creates workflow_shares and workflow_room_members tables
 * for role-based multiplayer collaboration rooms and Shared Rooms history.
 */
export const initCollabTables = async () => {
  await sql`
    CREATE TABLE IF NOT EXISTS workflow_shares (
      workflow_id UUID PRIMARY KEY REFERENCES workflows(id) ON DELETE CASCADE,
      owner_id TEXT NOT NULL,
      invite_token TEXT UNIQUE NOT NULL,
      access_role TEXT NOT NULL DEFAULT 'private' CHECK (access_role IN ('private', 'view', 'edit')),
      updated_at TIMESTAMPTZ DEFAULT NOW()
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_workflow_shares_invite_token
    ON workflow_shares(invite_token);
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS workflow_room_members (
      workflow_id UUID NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL,
      invite_token TEXT NOT NULL DEFAULT '',
      last_joined_at TIMESTAMPTZ DEFAULT NOW(),
      PRIMARY KEY (workflow_id, user_id)
    );
  `;

  await sql`
    CREATE INDEX IF NOT EXISTS idx_workflow_room_members_user_id
    ON workflow_room_members(user_id);
  `;
};

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  initCollabTables()
    .then(() => {
      console.log("✅ workflow_shares & workflow_room_members tables verified.");
      process.exit(0);
    })
    .catch((error) => {
      console.error(
        "Failed to initialize collaboration tables:",
        error?.code || error?.name || "UNKNOWN_ERROR"
      );
      process.exit(1);
    });
}
