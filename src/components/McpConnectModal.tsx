import React, { useState } from 'react';
import { useNotes } from '../context/NotesContext';
import { X, Copy, Check, Plug, ShieldCheck, Terminal, Sparkles } from 'lucide-react';

interface McpConnectModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const McpConnectModal: React.FC<McpConnectModalProps> = ({ isOpen, onClose }) => {
  const { roomId, syncNow } = useNotes();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen) return null;

  const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const oneLiner = `npx tsx mcp-server.ts --room ${roomId} --url ${origin}`;
  const httpEndpoint = `${origin}/api/mcp?room=${encodeURIComponent(roomId)}`;
  const configJson = JSON.stringify(
    {
      mcpServers: {
        'open-notes': {
          command: 'npx',
          args: ['tsx', 'mcp-server.ts', '--room', roomId, '--url', origin],
        },
      },
    },
    null,
    2
  );

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 select-none"
      onClick={onClose}
    >
      <div
        className="liquid-glass-panel bg-white/95 dark:bg-[#252528]/95 rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 w-full max-w-lg overflow-hidden flex flex-col text-slate-800 dark:text-neutral-100 animate-in fade-in zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-purple-500/15 flex items-center justify-center text-purple-600 dark:text-purple-400">
              <Plug className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold">Connect Any AI Tool via MCP</h3>
              <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                Zero-setup Model Context Protocol for Claude, Cursor, Windsurf &amp; VS Code
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200 hover:bg-black/5 dark:hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs overflow-y-auto max-h-[75vh]">
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300">
            <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong>AES-256-GCM Privacy Shield Active:</strong> Locked notes are automatically encrypted on disk and redacted from all MCP tools (<code className="font-mono">read_note</code>, <code className="font-mono">search_notes</code>).
            </div>
          </div>

          {/* One-Liner CLI */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold flex items-center gap-1.5 text-slate-700 dark:text-neutral-200">
                <Terminal className="w-3.5 h-3.5 text-[#EAA836]" />
                <span>One-Liner MCP Command</span>
              </label>
              <button
                onClick={() => handleCopy('oneliner', oneLiner)}
                className="flex items-center gap-1 text-[11px] font-semibold text-[#EAA836] hover:underline"
              >
                {copiedKey === 'oneliner' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'oneliner' ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
            <div className="p-2.5 rounded-xl bg-black/5 dark:bg-black/30 border border-black/10 dark:border-white/10 font-mono text-[11px] break-all select-text">
              {oneLiner}
            </div>
          </div>

          {/* HTTP Endpoint */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold flex items-center gap-1.5 text-slate-700 dark:text-neutral-200">
                <Sparkles className="w-3.5 h-3.5 text-purple-500" />
                <span>Direct HTTP MCP Endpoint (JSON-RPC 2.0)</span>
              </label>
              <button
                onClick={() => handleCopy('http', httpEndpoint)}
                className="flex items-center gap-1 text-[11px] font-semibold text-[#EAA836] hover:underline"
              >
                {copiedKey === 'http' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'http' ? 'Copied!' : 'Copy'}</span>
              </button>
            </div>
            <div className="p-2.5 rounded-xl bg-black/5 dark:bg-black/30 border border-black/10 dark:border-white/10 font-mono text-[11px] break-all select-text">
              {httpEndpoint}
            </div>
          </div>

          {/* Claude / Cursor Config JSON */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="font-semibold text-slate-700 dark:text-neutral-200">
                Claude Desktop / Cursor / Windsurf Config (<code className="font-mono">mcp.json</code>)
              </label>
              <button
                onClick={() => handleCopy('json', configJson)}
                className="flex items-center gap-1 text-[11px] font-semibold text-[#EAA836] hover:underline"
              >
                {copiedKey === 'json' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'json' ? 'Copied!' : 'Copy JSON'}</span>
              </button>
            </div>
            <pre className="p-3 rounded-xl bg-black/5 dark:bg-black/30 border border-black/10 dark:border-white/10 font-mono text-[11px] overflow-x-auto select-text leading-relaxed">
              {configJson}
            </pre>
          </div>

          <div className="pt-1 flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400">
            <span>Tools: list_notes, search_notes, read_note, create_note, append_to_note, list_folders</span>
            <button
              onClick={() => syncNow()}
              className="px-3 py-1.5 rounded-lg bg-[#EAA836] hover:bg-[#D89626] text-white font-semibold shrink-0 ml-2"
            >
              Sync Room Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
