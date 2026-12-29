import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const workspaceEnvPath = path.resolve(serverDirectory, '../.env.local');
const serverEnvPath = path.resolve(serverDirectory, '.env');

dotenv.config({ path: workspaceEnvPath, quiet: true });
dotenv.config({ path: serverEnvPath, quiet: true });
