#!/usr/bin/env node
import readline from 'readline';

/**
 * Open Notes — Zero-Setup Stdio MCP Server
 *
 * One-liner usage with Claude Desktop, Cursor, Windsurf, or any MCP client:
 *   npx tsx mcp-server.ts --room my-personal-notes
 *
 * Optional env vars:
 *   OPEN_NOTES_URL=http://localhost:3000
 *   OPEN_NOTES_ROOM=my-personal-notes
 */

const args = process.argv.slice(2);
const roomFlagIdx = args.indexOf('--room');
const urlFlagIdx = args.indexOf('--url');
const keyFlagIdx = args.indexOf('--key');
const secretFlagIdx = args.indexOf('--secret');

const ROOM_ID =
  (roomFlagIdx !== -1 && args[roomFlagIdx + 1]) ||
  process.env.OPEN_NOTES_ROOM ||
  'my-personal-notes';

const BASE_URL = (
  (urlFlagIdx !== -1 && args[urlFlagIdx + 1]) ||
  process.env.OPEN_NOTES_URL ||
  'http://localhost:3000'
).replace(/\/$/, '');

const MCP_KEY =
  (keyFlagIdx !== -1 && args[keyFlagIdx + 1]) ||
  process.env.OPEN_NOTES_MCP_KEY ||
  '';

const SYNC_SECRET =
  (secretFlagIdx !== -1 && args[secretFlagIdx + 1]) ||
  process.env.OPEN_NOTES_SYNC_SECRET ||
  '';

const MCP_ENDPOINT = `${BASE_URL}/api/mcp?room=${encodeURIComponent(ROOM_ID)}`;

const rl = readline.createInterface({
  input: process.stdin,
  terminal: false,
});

rl.on('line', async (line: string) => {
  const trimmed = line.trim();
  if (!trimmed) return;

  let reqId: unknown = null;
  try {
    const payload = JSON.parse(trimmed);
    reqId = payload.id ?? null;

    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (MCP_KEY) headers['x-mcp-key'] = MCP_KEY;
    if (SYNC_SECRET) headers['x-sync-secret'] = SYNC_SECRET;

    const response = await fetch(MCP_ENDPOINT, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });

    if (response.status === 204) {
      return;
    }

    const data = await response.json();
    process.stdout.write(`${JSON.stringify(data)}\n`);
  } catch (err: any) {
    const errPayload = {
      jsonrpc: '2.0',
      id: reqId,
      error: {
        code: -32603,
        message: `Open Notes MCP bridge error: ${err?.message || 'Failed to reach Open Notes server'}`,
      },
    };
    process.stdout.write(`${JSON.stringify(errPayload)}\n`);
  }
});
