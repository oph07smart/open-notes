import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProduction = process.env.NODE_ENV === 'production';

app.use(express.json({ limit: '10mb' }));

import crypto from 'crypto';

interface RoomStore {
  lastUpdated: number;
  notes: any[];
  folders: any[];
  secretHash?: string; // SHA-256 hash of room password/secret
}
const roomSyncStore = new Map<string, RoomStore>();

// Server security configuration
const MCP_API_KEY = process.env.OPEN_NOTES_MCP_KEY || '';
const SYNC_REQUIRE_AUTH = process.env.OPEN_NOTES_REQUIRE_AUTH === 'true';
const BIND_HOST = process.env.HOST || (process.env.NODE_ENV === 'production' ? '0.0.0.0' : '127.0.0.1');

function timingSafeMatch(a: string, b: string): boolean {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function hashSecret(secret: string): string {
  return crypto.createHash('sha256').update(secret).digest('hex');
}

function sanitizeRoomId(roomId: string): string {
  // Allow alphanumeric, dashes and underscores, length between 3 and 64
  const cleaned = String(roomId || '').trim();
  if (!/^[a-zA-Z0-9_-]{3,64}$/.test(cleaned)) {
    throw new Error('Invalid roomId. Must be 3-64 alphanumeric, dash, or underscore characters.');
  }
  return cleaned;
}

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'open-notes',
    version: '1.0.0',
    authRequired: SYNC_REQUIRE_AUTH || !!MCP_API_KEY,
    uptime: process.uptime(),
  });
});

// Device Sync Endpoint: Fetch room state
app.get('/api/sync/:roomId', (req, res) => {
  try {
    const roomId = sanitizeRoomId(req.params.roomId);
    const clientSecret = (req.headers['x-sync-secret'] as string) || (req.query.secret as string) || '';
    const store = roomSyncStore.get(roomId);

    if (!store) {
      return res.json({
        roomId,
        lastUpdated: 0,
        notes: [],
        folders: [],
      });
    }

    // If room is protected with a secret, verify it
    if (store.secretHash) {
      if (!clientSecret || !timingSafeMatch(hashSecret(clientSecret), store.secretHash)) {
        return res.status(401).json({
          error: 'Unauthorized: Incorrect or missing room sync secret.',
        });
      }
    } else if (SYNC_REQUIRE_AUTH && !clientSecret) {
      return res.status(401).json({
        error: 'Unauthorized: Room sync secret required by server configuration.',
      });
    }

    return res.json({
      roomId,
      lastUpdated: store.lastUpdated,
      notes: store.notes,
      folders: store.folders,
    });
  } catch (err: any) {
    return res.status(400).json({ error: err?.message || 'Invalid request' });
  }
});

// Device Sync Endpoint: Push / Merge room state
app.post('/api/sync/:roomId', (req, res) => {
  try {
    const roomId = sanitizeRoomId(req.params.roomId);
    const clientSecret = (req.headers['x-sync-secret'] as string) || (req.body?.secret as string) || '';
    const { notes = [], folders = [], lastUpdated = Date.now(), setSecret } = req.body;

    if (!Array.isArray(notes) || !Array.isArray(folders)) {
      return res.status(400).json({ error: 'Payload notes and folders must be arrays.' });
    }

    const existing = roomSyncStore.get(roomId);

    // If room already has a secret hash, enforce verification
    if (existing?.secretHash) {
      if (!clientSecret || !timingSafeMatch(hashSecret(clientSecret), existing.secretHash)) {
        return res.status(401).json({
          error: 'Unauthorized: Incorrect or missing room sync secret.',
        });
      }
    } else if (SYNC_REQUIRE_AUTH && !clientSecret && !setSecret) {
      return res.status(401).json({
        error: 'Unauthorized: Room sync secret required by server configuration.',
      });
    }

    const newSecretHash = setSecret ? hashSecret(setSecret) : (clientSecret ? hashSecret(clientSecret) : existing?.secretHash);

    if (!existing) {
      roomSyncStore.set(roomId, {
        lastUpdated,
        notes,
        folders,
        secretHash: newSecretHash,
      });
      return res.json({ success: true, count: notes.length });
    }

    // Merge notes by id with last-write-wins by updatedAt
    const noteMap = new Map<string, any>();
    for (const n of existing.notes) {
      noteMap.set(n.id, n);
    }
    for (const n of notes) {
      const prev = noteMap.get(n.id);
      if (!prev || (n.updatedAt || 0) >= (prev.updatedAt || 0)) {
        noteMap.set(n.id, n);
      }
    }

    // Merge folders
    const folderMap = new Map<string, any>();
    for (const f of existing.folders) {
      folderMap.set(f.id, f);
    }
    for (const f of folders) {
      folderMap.set(f.id, f);
    }

    const mergedNotes = Array.from(noteMap.values());
    const mergedFolders = Array.from(folderMap.values());

    roomSyncStore.set(roomId, {
      lastUpdated: Date.now(),
      notes: mergedNotes,
      folders: mergedFolders,
      secretHash: newSecretHash,
    });

    return res.json({
      success: true,
      notes: mergedNotes,
      folders: mergedFolders,
      lastUpdated: Date.now(),
    });
  } catch (err: any) {
    return res.status(400).json({ error: err?.message || 'Invalid request' });
  }
});

// Model Context Protocol (MCP) JSON-RPC 2.0 Endpoint for AI Tools
app.post('/api/mcp', (req, res) => {
  // Authentication check if OPEN_NOTES_MCP_KEY is configured
  if (MCP_API_KEY) {
    const authHeader = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const headerKey = (req.headers['x-mcp-key'] as string) || '';
    const queryKey = (req.query.key as string) || '';
    const providedKey = authHeader || headerKey || queryKey;

    if (!providedKey || !timingSafeMatch(providedKey, MCP_API_KEY)) {
      return res.status(401).json({
        jsonrpc: '2.0',
        id: req.body?.id ?? null,
        error: { code: -32000, message: 'Unauthorized: Invalid or missing MCP authorization key.' },
      });
    }
  }

  let roomId = 'my-personal-notes';
  try {
    const rawRoom = (req.query.room as string) || (req.headers['x-room-id'] as string) || 'my-personal-notes';
    roomId = sanitizeRoomId(rawRoom);
  } catch (err: any) {
    return res.status(400).json({
      jsonrpc: '2.0',
      id: req.body?.id ?? null,
      error: { code: -32602, message: err?.message || 'Invalid room parameter' },
    });
  }

  const clientSecret = (req.headers['x-sync-secret'] as string) || (req.query.secret as string) || '';
  const store = roomSyncStore.get(roomId);
  if (store?.secretHash) {
    if (!clientSecret || !timingSafeMatch(hashSecret(clientSecret), store.secretHash)) {
      return res.status(401).json({
        jsonrpc: '2.0',
        id: req.body?.id ?? null,
        error: { code: -32000, message: 'Unauthorized: Room sync secret required to access notes.' },
      });
    }
  }

  const { jsonrpc, id, method, params } = req.body || {};

  if (jsonrpc !== '2.0' || !method) {
    return res.status(400).json({
      jsonrpc: '2.0',
      id: id ?? null,
      error: { code: -32600, message: 'Invalid JSON-RPC 2.0 Request' },
    });
  }

  const getStore = () => {
    if (!roomSyncStore.has(roomId)) {
      roomSyncStore.set(roomId, { lastUpdated: Date.now(), notes: [], folders: [] });
    }
    return roomSyncStore.get(roomId)!;
  };

  if (method === 'initialize') {
    return res.json({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: '2024-11-05',
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: 'open-notes-mcp', version: '1.0.0' },
      },
    });
  }

  if (method === 'notifications/initialized') {
    return res.status(204).end();
  }

  if (method === 'tools/list') {
    return res.json({
      jsonrpc: '2.0',
      id,
      result: {
        tools: [
          {
            name: 'list_notes',
            description: 'List all non-deleted notes in Open Notes (AES-256-GCM locked notes are shielded).',
            inputSchema: {
              type: 'object',
              properties: { folderId: { type: 'string', description: 'Optional folder ID filter' } },
            },
          },
          {
            name: 'search_notes',
            description: 'Search unlocked notes by keyword, title, or #tag.',
            inputSchema: {
              type: 'object',
              properties: { query: { type: 'string', description: 'Search keyword or tag' } },
              required: ['query'],
            },
          },
          {
            name: 'read_note',
            description: 'Read the full markdown content of a note by ID or title.',
            inputSchema: {
              type: 'object',
              properties: { idOrTitle: { type: 'string', description: 'Note ID or exact/partial title' } },
              required: ['idOrTitle'],
            },
          },
          {
            name: 'create_note',
            description: 'Create a new note in Open Notes and sync it to the active workspace.',
            inputSchema: {
              type: 'object',
              properties: {
                title: { type: 'string' },
                body: { type: 'string' },
                folderId: { type: 'string' },
              },
              required: ['title', 'body'],
            },
          },
          {
            name: 'append_to_note',
            description: 'Append markdown content to an existing unlocked note.',
            inputSchema: {
              type: 'object',
              properties: {
                idOrTitle: { type: 'string' },
                content: { type: 'string' },
              },
              required: ['idOrTitle', 'content'],
            },
          },
          {
            name: 'list_folders',
            description: 'List all folders in Open Notes.',
            inputSchema: { type: 'object', properties: {} },
          },
        ],
      },
    });
  }

  if (method === 'tools/call') {
    const store = getStore();
    const toolName = params?.name;
    const args = params?.arguments || {};

    if (toolName === 'list_folders') {
      return res.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(store.folders, null, 2) }],
        },
      });
    }

    if (toolName === 'list_notes') {
      const active = store.notes
        .filter((n: any) => !n.isDeleted && (!args.folderId || n.folderId === args.folderId))
        .map((n: any) => ({
          id: n.id,
          title: n.title,
          folderId: n.folderId,
          tags: n.tags || [],
          isLocked: !!n.isLocked,
          updatedAt: n.updatedAt,
        }));
      return res.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(active, null, 2) }] },
      });
    }

    if (toolName === 'search_notes') {
      const q = String(args.query || '').toLowerCase();
      const matches = store.notes
        .filter((n: any) => {
          if (n.isDeleted || n.isLocked) return false;
          return (
            (n.title || '').toLowerCase().includes(q) ||
            (n.body || '').toLowerCase().includes(q) ||
            (n.tags || []).some((t: string) => t.toLowerCase().includes(q))
          );
        })
        .map((n: any) => ({ id: n.id, title: n.title, tags: n.tags, snippet: (n.body || '').slice(0, 180) }));
      return res.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: JSON.stringify(matches, null, 2) }] },
      });
    }

    if (toolName === 'read_note') {
      const target = String(args.idOrTitle || '').toLowerCase();
      const note = store.notes.find(
        (n: any) => !n.isDeleted && (n.id === args.idOrTitle || (n.title || '').toLowerCase().includes(target))
      );
      if (!note) {
        return res.json({
          jsonrpc: '2.0',
          id,
          result: { isError: true, content: [{ type: 'text', text: 'Note not found.' }] },
        });
      }
      if (note.isLocked) {
        return res.json({
          jsonrpc: '2.0',
          id,
          result: {
            content: [
              {
                type: 'text',
                text: `[ENCRYPTED: "${note.title}" is protected with AES-256-GCM. AI tools cannot access locked notes.]`,
              },
            ],
          },
        });
      }
      return res.json({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: `# ${note.title}\n\n${note.body}` }],
        },
      });
    }

    if (toolName === 'create_note') {
      const newNote = {
        id: `note-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        title: String(args.title || 'AI Note'),
        body: String(args.body || ''),
        folderId: String(args.folderId || 'notes'),
        tags: [],
        isPinned: false,
        isLocked: false,
        isDeleted: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      store.notes.unshift(newNote);
      store.lastUpdated = Date.now();
      return res.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: `Created note "${newNote.title}" (ID: ${newNote.id})` }] },
      });
    }

    if (toolName === 'append_to_note') {
      const target = String(args.idOrTitle || '').toLowerCase();
      const note = store.notes.find(
        (n: any) => !n.isDeleted && (n.id === args.idOrTitle || (n.title || '').toLowerCase().includes(target))
      );
      if (!note) {
        return res.json({
          jsonrpc: '2.0',
          id,
          result: { isError: true, content: [{ type: 'text', text: 'Note not found.' }] },
        });
      }
      if (note.isLocked) {
        return res.json({
          jsonrpc: '2.0',
          id,
          result: { isError: true, content: [{ type: 'text', text: 'Cannot modify an AES-256-GCM locked note.' }] },
        });
      }
      note.body = `${note.body || ''}\n\n${String(args.content || '')}`.trim();
      note.updatedAt = Date.now();
      store.lastUpdated = Date.now();
      return res.json({
        jsonrpc: '2.0',
        id,
        result: { content: [{ type: 'text', text: `Updated note "${note.title}".` }] },
      });
    }

    return res.json({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Unknown tool: ${toolName}` },
    });
  }

  return res.json({
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  });
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  app.listen(PORT, BIND_HOST, () => {
    console.log(`Open Notes Server listening on http://${BIND_HOST}:${PORT}`);
  });
}

startServer();
