import React, { useEffect, useRef, useState, useMemo } from 'react';
import { useNotes } from '../context/NotesContext';
import { extractNoteLinks } from '../utils/notes-logic';
import { X, Network, Focus, RotateCcw, Lock, Hash, FileText } from 'lucide-react';

interface KnowledgeGraphModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface GraphNode {
  id: string;
  label: string;
  kind: 'note' | 'tag';
  isLocked?: boolean;
  isSelected?: boolean;
  degree: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

interface GraphEdge {
  source: string;
  target: string;
  kind: 'link' | 'tag';
}

export const KnowledgeGraphModal: React.FC<KnowledgeGraphModalProps> = ({ isOpen, onClose }) => {
  const { notes, selectedNoteId, setSelectedNoteId, setActiveTag } = useNotes();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [scope, setScope] = useState<'global' | 'local'>('global');
  const [showTags, setShowTags] = useState(true);
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [resetTick, setResetTick] = useState(0);

  // Escape closes the graph
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const nodesRef = useRef<GraphNode[]>([]);
  const edgesRef = useRef<GraphEdge[]>([]);
  const draggingNodeRef = useRef<GraphNode | null>(null);
  const isPanningRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const alphaRef = useRef(1);

  // Build graph topology from notes + [[wikilinks]] / >>links + #tags
  const { initialNodes, initialEdges } = useMemo(() => {
    const activeNotes = notes.filter(n => !n.isDeleted);
    const nodeMap = new Map<string, GraphNode>();
    const edges: GraphEdge[] = [];

    const titleToId = new Map<string, string>();
    for (const n of activeNotes) {
      titleToId.set(n.title.toLowerCase(), n.id);
    }

    // Create note nodes
    for (const n of activeNotes) {
      nodeMap.set(n.id, {
        id: n.id,
        label: n.title || 'Untitled',
        kind: 'note',
        isLocked: n.isLocked,
        isSelected: n.id === selectedNoteId,
        degree: 1,
        x: (Math.random() - 0.5) * 380,
        y: (Math.random() - 0.5) * 280,
        vx: 0,
        vy: 0,
      });
    }

    // Extract note-to-note links (skipping body of locked notes)
    for (const n of activeNotes) {
      if (n.isLocked) continue;
      const links = extractNoteLinks(n.body || '');
      for (const linkTitle of links) {
        const targetId = titleToId.get(linkTitle.toLowerCase());
        if (targetId && targetId !== n.id) {
          edges.push({ source: n.id, target: targetId, kind: 'link' });
          const srcNode = nodeMap.get(n.id);
          const dstNode = nodeMap.get(targetId);
          if (srcNode) srcNode.degree += 1;
          if (dstNode) dstNode.degree += 1;
        }
      }

      // Tag nodes & edges
      if (showTags && n.tags) {
        for (const t of n.tags) {
          const tagId = `tag:${t.toLowerCase()}`;
          if (!nodeMap.has(tagId)) {
            nodeMap.set(tagId, {
              id: tagId,
              label: `#${t}`,
              kind: 'tag',
              degree: 1,
              x: (Math.random() - 0.5) * 420,
              y: (Math.random() - 0.5) * 320,
              vx: 0,
              vy: 0,
            });
          }
          edges.push({ source: n.id, target: tagId, kind: 'tag' });
          const tagNode = nodeMap.get(tagId)!;
          tagNode.degree += 1;
          const noteNode = nodeMap.get(n.id);
          if (noteNode) noteNode.degree += 0.5;
        }
      }
    }

    // If local scope, filter to selectedNoteId and 1-hop neighbors
    if (scope === 'local' && selectedNoteId && nodeMap.has(selectedNoteId)) {
      const keepIds = new Set<string>([selectedNoteId]);
      for (const e of edges) {
        if (e.source === selectedNoteId) keepIds.add(e.target);
        if (e.target === selectedNoteId) keepIds.add(e.source);
      }
      return {
        initialNodes: Array.from(nodeMap.values()).filter(n => keepIds.has(n.id)),
        initialEdges: edges.filter(e => keepIds.has(e.source) && keepIds.has(e.target)),
      };
    }

    return {
      initialNodes: Array.from(nodeMap.values()),
      initialEdges: edges,
    };
  }, [notes, selectedNoteId, scope, showTags, resetTick]);

  // Sync refs when topology changes and wake simulation
  useEffect(() => {
    nodesRef.current = initialNodes.map(n => ({ ...n }));
    edgesRef.current = initialEdges;
    alphaRef.current = 1;
  }, [initialNodes, initialEdges]);

  // Force-directed simulation & 60fps Canvas loop
  useEffect(() => {
    if (!isOpen) return;
    let animId: number;

    const tick = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      if (canvas.width !== Math.floor(rect.width * dpr) || canvas.height !== Math.floor(rect.height * dpr)) {
        canvas.width = Math.floor(rect.width * dpr);
        canvas.height = Math.floor(rect.height * dpr);
      }

      const nodes = nodesRef.current;
      const edges = edgesRef.current;
      const nodeById = new Map(nodes.map(n => [n.id, n]));

      // Physics step with alpha cooling so graph settles cleanly and stops moving
      const alpha = alphaRef.current;
      if (alpha > 0.008 || draggingNodeRef.current) {
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          if (a === draggingNodeRef.current) continue;

          // Gentle center pull
          a.vx -= a.x * 0.003 * alpha;
          a.vy -= a.y * 0.003 * alpha;

          for (let j = i + 1; j < nodes.length; j++) {
            const b = nodes[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const distSq = dx * dx + dy * dy + 35;
            const dist = Math.sqrt(distSq);
            const repulse = (1100 / distSq) * alpha;
            const fx = (dx / dist) * repulse;
            const fy = (dy / dist) * repulse;
            a.vx += fx;
            a.vy += fy;
            if (b !== draggingNodeRef.current) {
              b.vx -= fx;
              b.vy -= fy;
            }
          }
        }

        for (const e of edges) {
          const s = nodeById.get(e.source);
          const t = nodeById.get(e.target);
          if (!s || !t) continue;
          const dx = t.x - s.x;
          const dy = t.y - s.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 1;
          const targetDist = e.kind === 'link' ? 115 : 88;
          const force = (dist - targetDist) * 0.025 * alpha;
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          if (s !== draggingNodeRef.current) {
            s.vx += fx;
            s.vy += fy;
          }
          if (t !== draggingNodeRef.current) {
            t.vx -= fx;
            t.vy -= fy;
          }
        }

        for (const n of nodes) {
          if (n === draggingNodeRef.current) continue;
          n.vx *= 0.8;
          n.vy *= 0.8;
          n.x += n.vx;
          n.y += n.vy;
        }

        alphaRef.current = Math.max(0, alpha * 0.96);
      }

      // Render
      const isDark = document.documentElement.classList.contains('dark');
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, rect.width, rect.height);

      ctx.translate(rect.width / 2 + pan.x, rect.height / 2 + pan.y);
      ctx.scale(zoom, zoom);

      // Connected set for hovered node
      const connectedIds = new Set<string>();
      if (hoveredNode) {
        connectedIds.add(hoveredNode.id);
        for (const e of edges) {
          if (e.source === hoveredNode.id) connectedIds.add(e.target);
          if (e.target === hoveredNode.id) connectedIds.add(e.source);
        }
      }

      // Draw edges
      for (const e of edges) {
        const s = nodeById.get(e.source);
        const t = nodeById.get(e.target);
        if (!s || !t) continue;

        const isHighlighted = hoveredNode && (e.source === hoveredNode.id || e.target === hoveredNode.id);
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        ctx.lineWidth = isHighlighted ? 2 : 1;
        ctx.strokeStyle = isHighlighted
          ? '#EAA836'
          : e.kind === 'link'
          ? isDark
            ? 'rgba(255,255,255,0.22)'
            : 'rgba(0,0,0,0.18)'
          : isDark
          ? 'rgba(148,163,184,0.14)'
          : 'rgba(0,0,0,0.08)';
        ctx.stroke();
      }

      // Draw nodes
      for (const n of nodes) {
        const isDimmed = hoveredNode && !connectedIds.has(n.id);
        const radius = n.kind === 'tag' ? 6 + Math.min(n.degree, 6) : 8 + Math.min(n.degree * 2, 12);

        ctx.globalAlpha = isDimmed ? 0.25 : 1;

        // Glow for selected or hovered
        if (n.isSelected || n.id === hoveredNode?.id) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, radius + 5, 0, Math.PI * 2);
          ctx.fillStyle = n.kind === 'tag' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(234, 168, 54, 0.25)';
          ctx.fill();
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
        if (n.kind === 'tag') {
          ctx.fillStyle = isDark ? '#0EA5E9' : '#E0F2FE';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = '#0284C7';
          ctx.stroke();
        } else if (n.isSelected) {
          ctx.fillStyle = '#EAA836';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#FFFFFF';
          ctx.stroke();
        } else {
          ctx.fillStyle = isDark ? '#2C2C2E' : '#FFFFFF';
          ctx.fill();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = n.isLocked ? '#EF4444' : isDark ? '#52525B' : '#D1D5DB';
          ctx.stroke();
        }

        // Crisp Label (pixel-aligned for razor-sharp Retina rendering)
        ctx.font = `${n.isSelected ? '600' : '500'} 11.5px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif`;
        ctx.fillStyle = isDark ? '#F5F5F7' : '#1D1D1F';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        const shortLabel = n.label.length > 24 ? `${n.label.slice(0, 22)}…` : n.label;
        ctx.fillText(shortLabel, Math.round(n.x), Math.round(n.y + radius + 6));
        ctx.globalAlpha = 1;
      }

      ctx.restore();
      animId = requestAnimationFrame(tick);
    };

    animId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(animId);
  }, [isOpen, hoveredNode, zoom, pan]);

  if (!isOpen) return null;

  const toWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: (clientX - rect.left - rect.width / 2 - pan.x) / zoom,
      y: (clientY - rect.top - rect.height / 2 - pan.y) / zoom,
    };
  };

  const findNodeAt = (wx: number, wy: number): GraphNode | null => {
    for (let i = nodesRef.current.length - 1; i >= 0; i--) {
      const n = nodesRef.current[i];
      const radius = n.kind === 'tag' ? 12 : 16;
      const dx = wx - n.x;
      const dy = wy - n.y;
      if (dx * dx + dy * dy <= radius * radius) {
        return n;
      }
    }
    return null;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    lastMouseRef.current = { x: e.clientX, y: e.clientY };
    const { x, y } = toWorldCoords(e.clientX, e.clientY);
    const hit = findNodeAt(x, y);
    if (hit) {
      draggingNodeRef.current = hit;
    } else {
      isPanningRef.current = true;
    }
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = toWorldCoords(e.clientX, e.clientY);
    if (draggingNodeRef.current) {
      draggingNodeRef.current.x = x;
      draggingNodeRef.current.y = y;
      draggingNodeRef.current.vx = 0;
      draggingNodeRef.current.vy = 0;
      alphaRef.current = 0.35;
      return;
    }
    if (isPanningRef.current) {
      const dx = e.clientX - lastMouseRef.current.x;
      const dy = e.clientY - lastMouseRef.current.y;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      setPan(prev => ({ x: prev.x + dx, y: prev.y + dy }));
      return;
    }
    const hit = findNodeAt(x, y);
    setHoveredNode(hit);
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasDragging = draggingNodeRef.current;
    draggingNodeRef.current = null;
    isPanningRef.current = false;

    // If click without much movement on a node, open it
    const dx = Math.abs(e.clientX - lastMouseRef.current.x);
    const dy = Math.abs(e.clientY - lastMouseRef.current.y);
    if (wasDragging && dx < 4 && dy < 4) {
      if (wasDragging.kind === 'note') {
        setSelectedNoteId(wasDragging.id);
        onClose();
      } else if (wasDragging.kind === 'tag') {
        setActiveTag(wasDragging.label.replace(/^#/, ''));
        onClose();
      }
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 select-none"
      onClick={onClose}
    >
      <div
        className="bg-[#F5F5F7] dark:bg-[#1C1C1E] rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 w-full max-w-5xl h-[82vh] flex flex-col overflow-hidden relative"
        onClick={e => e.stopPropagation()}
      >
        {/* Floating Header Controls */}
        <div className="liquid-glass-bar h-12 px-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between shrink-0 z-10">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#EAA836]/20 flex items-center justify-center text-[#EAA836]">
              <Network className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-slate-900 dark:text-neutral-100">
                Second Brain Knowledge Graph
              </h3>
              <p className="text-[10px] text-slate-500 dark:text-neutral-400">
                Click any note or #tag node to jump directly · Drag to rearrange
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Global vs Local Graph Toggle */}
            <div className="flex items-center bg-black/5 dark:bg-white/10 p-0.5 rounded-lg text-[11px]">
              <button
                onClick={() => setScope('global')}
                className={`px-2.5 py-1 rounded-md font-medium transition-all ${
                  scope === 'global'
                    ? 'bg-white dark:bg-[#343437] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-neutral-400'
                }`}
              >
                Global Graph
              </button>
              <button
                onClick={() => setScope('local')}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-all ${
                  scope === 'local'
                    ? 'bg-white dark:bg-[#343437] text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-neutral-400'
                }`}
              >
                <Focus className="w-3 h-3" />
                <span>Local Note</span>
              </button>
            </div>

            <button
              onClick={() => setShowTags(prev => !prev)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                showTags
                  ? 'bg-sky-500/15 text-sky-600 dark:text-sky-400'
                  : 'bg-black/5 dark:bg-white/10 text-slate-500'
              }`}
            >
              <Hash className="w-3 h-3" />
              <span>Tags</span>
            </button>

            <button
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
                setResetTick(t => t + 1);
              }}
              title="Reset Graph Layout"
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Force Canvas */}
        <div className="flex-1 relative overflow-hidden">
          <canvas
            ref={canvasRef}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={handleMouseUp}
            onWheel={e => {
              const delta = e.deltaY > 0 ? 0.92 : 1.08;
              setZoom(prev => Math.min(2.5, Math.max(0.4, prev * delta)));
            }}
            className={`w-full h-full block ${hoveredNode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
          />

          {/* Legend Pill */}
          <div className="liquid-glass-bar absolute bottom-4 left-4 px-3 py-2 rounded-xl border border-black/10 dark:border-white/10 flex items-center gap-4 text-[11px] text-slate-600 dark:text-neutral-300">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EAA836]" />
              Active Note
            </span>
            <span className="flex items-center gap-1.5">
              <FileText className="w-3 h-3 text-slate-400" />
              Note
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500" />
              #Tag Hub
            </span>
            <span className="flex items-center gap-1.5">
              <Lock className="w-3 h-3 text-red-500" />
              AES-256 Encrypted
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
