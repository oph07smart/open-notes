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

// In-memory cross-device room sync store
interface RoomStore {
  lastUpdated: number;
  notes: any[];
  folders: any[];
}
const roomSyncStore = new Map<string, RoomStore>();

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    memoryUsage: process.memoryUsage(),
    uptime: process.uptime(),
  });
});

// Device Sync Endpoint: Fetch room state
app.get('/api/sync/:roomId', (req, res) => {
  const { roomId } = req.params;
  const store = roomSyncStore.get(roomId);
  if (!store) {
    return res.json({
      roomId,
      lastUpdated: 0,
      notes: [],
      folders: [],
    });
  }
  return res.json({
    roomId,
    lastUpdated: store.lastUpdated,
    notes: store.notes,
    folders: store.folders,
  });
});

// Device Sync Endpoint: Push / Merge room state
app.post('/api/sync/:roomId', (req, res) => {
  const { roomId } = req.params;
  const { notes = [], folders = [], lastUpdated = Date.now() } = req.body;

  const existing = roomSyncStore.get(roomId);
  if (!existing) {
    roomSyncStore.set(roomId, {
      lastUpdated,
      notes,
      folders,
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
  });

  return res.json({
    success: true,
    notes: mergedNotes,
    folders: mergedFolders,
    lastUpdated: Date.now(),
  });
});

// Model Context Protocol (MCP) JSON-RPC 2.0 Endpoint for AI Tools
app.post('/api/mcp', (req, res) => {
  const roomId = (req.query.room as string) || (req.headers['x-room-id'] as string) || 'my-personal-notes';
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Apple Notes Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
