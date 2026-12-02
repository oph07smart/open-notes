import React, { useEffect, useRef, useState, useMemo, useCallback } from 'react';
import { useNotes } from '../context/NotesContext';
import { extractNoteLinks } from '../utils/notes-logic';
import { X, Network, Focus, RotateCcw, Hash } from 'lucide-react';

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
  alpha: number;
  pinnedUntil: number;
}

interface GraphEdge {
  source: string;
  target: string;
  kind: 'link' | 'tag';
  alpha: number;
  curve: number;
}

export const KnowledgeGraphModal: React.FC<KnowledgeGraphModalProps> = ({ isOpen, onClose }) => {
  const { notes, selectedNoteId, setSelectedNoteId, setActiveTag } = useNotes();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [scope, setScope] = useState<'global' | 'local'>('global');
  const [showTags, setShowTags] = useState(true);
  const [hoveredNode, setHoveredNode] = useState<GraphNode | null>(null);
  const [resetTick, setResetTick] = useState(0);

  const nodesRef = useRef<GraphNode[]>([]);
  const edgesRef = useRef<GraphEdge[]>([]);
  const hoveredRef = useRef<GraphNode | null>(null);
  const draggingNodeRef = useRef<GraphNode | null>(null);
  const isPanningRef = useRef(false);
  const lastMouseRef = useRef({ x: 0, y: 0 });
  const alphaRef = useRef(1);
  const rafRef = useRef<number | null>(null);
  const wakeRef = useRef<() => void>(() => {});
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const viewRef = useRef({ zoom: 1, panX: 0, panY: 0, targetZoom: 1, targetPanX: 0, targetPanY: 0 });
  const reducedMotionRef = useRef(false);
  const fitAfterSyncRef = useRef(false);

  const fitToView = useCallback((animate: boolean) => {
    const nodes = nodesRef.current;
    const { width, height } = sizeRef.current;
    if (!nodes.length || width === 0 || height === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of nodes) {
      minX = Math.min(minX, n.x);
      maxX = Math.max(maxX, n.x);
      minY = Math.min(minY, n.y);
      maxY = Math.max(maxY, n.y);
    }

    const pad = 90;
    const gw = Math.max(1, maxX - minX);
    const gh = Math.max(1, maxY - minY);
    const zoom = Math.max(0.3, Math.min(4, Math.min((width - pad * 2) / gw, (height - pad * 2) / gh)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;

    const view = viewRef.current;
    view.targetZoom = zoom;
    view.targetPanX = -cx * zoom;
    view.targetPanY = -cy * zoom;
    if (!animate) {
      view.zoom = view.targetZoom;
      view.panX = view.targetPanX;
      view.panY = view.targetPanY;
    }
    wakeRef.current();
  }, []);

  // Zoom to fit shortly after opening, once the layout has mostly settled
  useEffect(() => {
    if (!isOpen) return;
    const t1 = window.setTimeout(() => fitToView(true), 60);
    return () => window.clearTimeout(t1);
  }, [isOpen, fitToView]);

  // Escape closes the graph; R fits the graph to the view
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
        return;
      }
      if ((event.key === 'r' || event.key === 'R') && !event.metaKey && !event.ctrlKey && !event.altKey) {
        const target = event.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
        fitToView(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose, fitToView]);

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
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        alpha: 1,
        pinnedUntil: 0,
      });
    }

    // Extract note-to-note links (skipping body of locked notes)
    for (const n of activeNotes) {
      if (n.isLocked) continue;
      const links = extractNoteLinks(n.body || '');
      for (const linkTitle of links) {
        const targetId = titleToId.get(linkTitle.toLowerCase());
        if (targetId && targetId !== n.id) {
          edges.push({ source: n.id, target: targetId, kind: 'link', alpha: 1, curve: 0 });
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
              x: 0,
              y: 0,
              vx: 0,
              vy: 0,
              alpha: 1,
              pinnedUntil: 0,
            });
          }
          edges.push({ source: n.id, target: tagId, kind: 'tag', alpha: 1, curve: 0 });
          const tagNode = nodeMap.get(tagId)!;
          tagNode.degree += 1;
          const noteNode = nodeMap.get(n.id);
          if (noteNode) noteNode.degree += 0.5;
        }
      }
    }

    let nodes = Array.from(nodeMap.values());
    let finalEdges = edges;

    // If local scope, filter to selectedNoteId and 1-hop neighbors
    if (scope === 'local' && selectedNoteId && nodeMap.has(selectedNoteId)) {
      const keepIds = new Set<string>([selectedNoteId]);
      for (const e of edges) {
        if (e.source === selectedNoteId) keepIds.add(e.target);
        if (e.target === selectedNoteId) keepIds.add(e.source);
      }
      nodes = nodes.filter(n => keepIds.has(n.id));
      finalEdges = edges.filter(e => keepIds.has(e.source) && keepIds.has(e.target));
    }

    // Phyllotaxis spiral gives a tidy first frame instead of random scatter.
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    nodes.forEach((n, i) => {
      const radius = 16 * Math.sqrt(i + 0.5);
      const angle = i * goldenAngle;
      n.x = Math.cos(angle) * radius;
      n.y = Math.sin(angle) * radius;
    });

    // Slight deterministic curvature so parallel links do not overlap.
    finalEdges.forEach((e, i) => {
      const sign = i % 2 === 0 ? 1 : -1;
      e.curve = sign * (0.05 + ((i * 37) % 10) * 0.004);
    });

    return { initialNodes: nodes, initialEdges: finalEdges };
  }, [notes, selectedNoteId, scope, showTags, resetTick]);

  // Sync refs when topology changes and wake simulation
  useEffect(() => {
    nodesRef.current = initialNodes.map(n => ({ ...n }));
    edgesRef.current = initialEdges.map(e => ({ ...e }));
    alphaRef.current = 1;
    if (fitAfterSyncRef.current) {
      fitAfterSyncRef.current = false;
      fitToView(false);
    }
    wakeRef.current();
  }, [initialNodes, initialEdges, fitToView]);

  // Keep the render loop's hover reference in sync and wake it for the fade.
  useEffect(() => {
    hoveredRef.current = hoveredNode;
    wakeRef.current();
  }, [hoveredNode]);

  // Force-directed simulation & 60fps Canvas loop
  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    reducedMotionRef.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      sizeRef.current = { width: rect.width, height: rect.height, dpr };
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
    };
    resize();
    const ro = new ResizeObserver(() => {
      resize();
      wake();
    });
    ro.observe(canvas);

    function simulate(alpha: number) {
      const nodes = nodesRef.current;
      const edges = edgesRef.current;
      const nodeById = new Map(nodes.map(n => [n.id, n]));
      const now = performance.now();

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        const aFixed = a === draggingNodeRef.current || a.pinnedUntil > now;

        // Weak centring gravity keeps disconnected islands on screen.
        if (!aFixed) {
          a.vx -= a.x * 0.002 * alpha;
          a.vy -= a.y * 0.002 * alpha;
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const bFixed = b === draggingNodeRef.current || b.pinnedUntil > now;
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const distSq = dx * dx + dy * dy + 0.01;
          const dist = Math.sqrt(distSq);
          // Repulsion, plus a firm minimum spacing so nodes (and their labels) never sit on top of each other.
          const force = Math.min(3, (2600 / distSq) * alpha) + (dist < 70 ? (70 - dist) * 0.12 : 0);
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;
          if (!aFixed) {
            a.vx += fx;
            a.vy += fy;
          }
          if (!bFixed) {
            b.vx -= fx;
            b.vy -= fy;
          }
        }
      }

      for (const e of edges) {
        const s = nodeById.get(e.source);
        const t = nodeById.get(e.target);
        if (!s || !t) continue;
        const sFixed = s === draggingNodeRef.current || s.pinnedUntil > now;
        const tFixed = t === draggingNodeRef.current || t.pinnedUntil > now;
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const dist = Math.sqrt(dx * dx + dy * dy) || 0.01;
        const force = (dist - 95) * 0.02 * alpha;
        const fx = (dx / dist) * force;
        const fy = (dy / dist) * force;
        if (!sFixed) {
          s.vx += fx;
          s.vy += fy;
        }
        if (!tFixed) {
          t.vx -= fx;
          t.vy -= fy;
        }
      }

      for (const n of nodes) {
        if (n === draggingNodeRef.current || n.pinnedUntil > now) continue;
        n.vx *= 0.85;
        n.vy *= 0.85;
        const speed = Math.hypot(n.vx, n.vy);
        if (speed > 8) {
          n.vx = (n.vx / speed) * 8;
          n.vy = (n.vy / speed) * 8;
        }
        n.x += n.vx;
        n.y += n.vy;
      }
    }

    // Settle the layout synchronously before the first frame, so the graph opens
    // already tidy and the fit-to-view below frames the final layout (no drifting).
    if (alphaRef.current > 0.5) {
      for (let i = 0; i < 300; i++) {
        simulate(1 - (i / 300) * 0.98);
      }
      alphaRef.current = 0.02;
      fitToView(false);
    }

    function render() {
      const ctx = canvasRef.current?.getContext('2d');
      if (!ctx) return;
      const { width, height, dpr } = sizeRef.current;
      if (width === 0 || height === 0) return;

      const nodes = nodesRef.current;
      const edges = edgesRef.current;
      const nodeById = new Map(nodes.map(n => [n.id, n]));
      const view = viewRef.current;
      const hovered = hoveredRef.current;
      const isDark = document.documentElement.classList.contains('dark');
      const interacting = !!draggingNodeRef.current || isPanningRef.current;

      // Smoothly ease the view toward its target.
      view.zoom += (view.targetZoom - view.zoom) * 0.2;
      view.panX += (view.targetPanX - view.panX) * 0.2;
      view.panY += (view.targetPanY - view.panY) * 0.2;
      if (Math.abs(view.targetZoom - view.zoom) < 0.001) view.zoom = view.targetZoom;
      if (Math.abs(view.targetPanX - view.panX) < 0.1) view.panX = view.targetPanX;
      if (Math.abs(view.targetPanY - view.panY) < 0.1) view.panY = view.targetPanY;

      // Physics with an alpha cooling schedule.
      if (!reducedMotionRef.current) {
        if (alphaRef.current > 0.0205 || interacting) {
          simulate(alphaRef.current);
          alphaRef.current = Math.max(0.02, alphaRef.current * 0.97);
        }
      } else if (interacting) {
        simulate(0.3);
      }

      // Hover neighbourhood.
      const connected = new Set<string>();
      if (hovered) {
        connected.add(hovered.id);
        for (const e of edges) {
          if (e.source === hovered.id) connected.add(e.target);
          if (e.target === hovered.id) connected.add(e.source);
        }
      }

      // Per-frame alpha interpolation gives the 150ms fade.
      let fading = false;
      for (const n of nodes) {
        const target = hovered ? (connected.has(n.id) ? 1 : 0.15) : 1;
        n.alpha += (target - n.alpha) * 0.25;
        if (Math.abs(target - n.alpha) > 0.01) fading = true;
      }
      for (const e of edges) {
        const isConn = hovered ? e.source === hovered.id || e.target === hovered.id : false;
        const target = hovered ? (isConn ? 1 : 0.15) : 1;
        e.alpha += (target - e.alpha) * 0.25;
        if (Math.abs(target - e.alpha) > 0.01) fading = true;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Background + subtle radial vignette.
      ctx.fillStyle = isDark ? '#1a1a1c' : '#f7f6f3';
      ctx.fillRect(0, 0, width, height);
      const vignette = ctx.createRadialGradient(
        width / 2,
        height / 2,
        Math.min(width, height) * 0.2,
        width / 2,
        height / 2,
        Math.max(width, height) * 0.75
      );
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(1, isDark ? 'rgba(0,0,0,0.35)' : 'rgba(0,0,0,0.06)');
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);

      ctx.save();
      ctx.translate(width / 2 + view.panX, height / 2 + view.panY);
      ctx.scale(view.zoom, view.zoom);

      // Edges: thin, slightly curved, amber when connected to the hovered node.
      for (const e of edges) {
        const s = nodeById.get(e.source);
        const t = nodeById.get(e.target);
        if (!s || !t) continue;
        const isConn = hovered ? e.source === hovered.id || e.target === hovered.id : false;
        const mx = (s.x + t.x) / 2;
        const my = (s.y + t.y) / 2;
        const dx = t.x - s.x;
        const dy = t.y - s.y;
        const cx = mx - dy * e.curve;
        const cy = my + dx * e.curve;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.quadraticCurveTo(cx, cy, t.x, t.y);
        ctx.lineWidth = 1;
        ctx.strokeStyle = isConn
          ? `rgba(232,163,58,${0.7 * e.alpha})`
          : `rgba(150,150,160,${0.18 * e.alpha})`;
        ctx.stroke();
      }

      // Nodes: small filled circles sized by degree.
      const showLabelsZoom = view.zoom > 1.1;
      for (const n of nodes) {
        const radius = Math.max(3, Math.min(14, 3 + 1.6 * Math.sqrt(n.degree)));
        const isHovered = hovered?.id === n.id;
        const isConn = hovered ? connected.has(n.id) : true;
        ctx.globalAlpha = n.alpha;

        if (n.isSelected) {
          ctx.shadowColor = 'rgba(232,163,58,0.9)';
          ctx.shadowBlur = 14;
        }

        ctx.beginPath();
        ctx.arc(n.x, n.y, radius, 0, Math.PI * 2);
        if (n.kind === 'tag' || n.isSelected) {
          ctx.fillStyle = '#E8A33A';
        } else {
          ctx.fillStyle = isDark ? '#a8a8b3' : '#6b6b75';
        }
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowColor = 'transparent';

        if (n.isLocked) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, radius + 2.5, 0, Math.PI * 2);
          ctx.lineWidth = 1.25;
          ctx.strokeStyle = 'rgba(239,68,68,0.75)';
          ctx.stroke();
        }

        const shouldLabel = isHovered || (hovered ? isConn : false) || showLabelsZoom || n.degree >= 3;
        if (shouldLabel) {
          const label = n.label.length > 24 ? `${n.label.slice(0, 23)}…` : n.label;
          // Keep labels the same on-screen size at any zoom (like Obsidian).
          const fs = 11 / Math.max(0.3, viewRef.current.zoom);
          ctx.font = `500 ${fs}px "Segoe UI Variable Text", "Segoe UI", -apple-system, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          const ly = n.y + radius + 4 / Math.max(0.3, viewRef.current.zoom);

          if (isHovered) {
            const w = ctx.measureText(label).width;
            const padX = 5 / Math.max(0.3, viewRef.current.zoom);
            const padY = 2 / Math.max(0.3, viewRef.current.zoom);
            const rx = n.x - w / 2 - padX;
            const ry = ly - padY;
            const rw = w + padX * 2;
            const rh = fs + padY * 2;
            const rr = 4;
            ctx.beginPath();
            ctx.moveTo(rx + rr, ry);
            ctx.arcTo(rx + rw, ry, rx + rw, ry + rh, rr);
            ctx.arcTo(rx + rw, ry + rh, rx, ry + rh, rr);
            ctx.arcTo(rx, ry + rh, rx, ry, rr);
            ctx.arcTo(rx, ry, rx + rw, ry, rr);
            ctx.closePath();
            ctx.fillStyle = isDark ? 'rgba(30,30,32,0.85)' : 'rgba(255,255,255,0.9)';
            ctx.fill();
          }

          ctx.fillStyle = isDark ? 'rgba(220,220,225,0.85)' : 'rgba(60,60,66,0.85)';
          ctx.fillText(label, n.x, ly);
        }
        ctx.globalAlpha = 1;
      }

      ctx.restore();

      const viewSettled =
        view.zoom === view.targetZoom &&
        view.panX === view.targetPanX &&
        view.panY === view.targetPanY;
      const physicsSettled = reducedMotionRef.current || alphaRef.current <= 0.0205;

      if (!interacting && !fading && viewSettled && physicsSettled) {
        rafRef.current = null;
        return;
      }
      rafRef.current = requestAnimationFrame(render);
    }

    function wake() {
      if (rafRef.current !== null) return;
      rafRef.current = requestAnimationFrame(render);
    }
    wakeRef.current = wake;

    // Native non-passive wheel listener so zoom can prevent page scroll.
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const view = viewRef.current;
      const cx = event.clientX - rect.left - rect.width / 2;
      const cy = event.clientY - rect.top - rect.height / 2;
      const factor = event.deltaY > 0 ? 0.9 : 1.1;
      const newZoom = Math.max(0.3, Math.min(4, view.targetZoom * factor));
      const wx = (cx - view.targetPanX) / view.targetZoom;
      const wy = (cy - view.targetPanY) / view.targetZoom;
      view.targetZoom = newZoom;
      view.targetPanX = cx - wx * newZoom;
      view.targetPanY = cy - wy * newZoom;
      wake();
    };
    canvas.addEventListener('wheel', onWheel, { passive: false });

    wake();

    return () => {
      ro.disconnect();
      canvas.removeEventListener('wheel', onWheel);
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      wakeRef.current = () => {};
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const toWorldCoords = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    const view = viewRef.current;
    return {
      x: (clientX - rect.left - rect.width / 2 - view.panX) / view.zoom,
      y: (clientY - rect.top - rect.height / 2 - view.panY) / view.zoom,
    };
  };

  const findNodeAt = (wx: number, wy: number): GraphNode | null => {
    for (let i = nodesRef.current.length - 1; i >= 0; i--) {
      const n = nodesRef.current[i];
      const radius = Math.max(3, Math.min(14, 3 + 1.6 * Math.sqrt(n.degree))) + 6;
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
      hit.pinnedUntil = 0;
      alphaRef.current = Math.max(alphaRef.current, 0.3);
    } else {
      isPanningRef.current = true;
    }
    wakeRef.current();
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = toWorldCoords(e.clientX, e.clientY);
    if (draggingNodeRef.current) {
      draggingNodeRef.current.x = x;
      draggingNodeRef.current.y = y;
      draggingNodeRef.current.vx = 0;
      draggingNodeRef.current.vy = 0;
      alphaRef.current = Math.max(alphaRef.current, 0.3);
      wakeRef.current();
      return;
    }
    if (isPanningRef.current) {
      const dx = e.clientX - lastMouseRef.current.x;
      const dy = e.clientY - lastMouseRef.current.y;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      const view = viewRef.current;
      view.panX += dx;
      view.panY += dy;
      view.targetPanX = view.panX;
      view.targetPanY = view.panY;
      wakeRef.current();
      return;
    }
    const hit = findNodeAt(x, y);
    if (hit !== hoveredRef.current) {
      hoveredRef.current = hit;
      setHoveredNode(hit);
      wakeRef.current();
    }
  };

  const handleMouseUp = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const wasDragging = draggingNodeRef.current;
    draggingNodeRef.current = null;
    isPanningRef.current = false;

    // If click without much movement on a node, open it
    const dx = Math.abs(e.clientX - lastMouseRef.current.x);
    const dy = Math.abs(e.clientY - lastMouseRef.current.y);
    if (wasDragging) {
      if (dx < 4 && dy < 4) {
        if (wasDragging.kind === 'note') {
          setSelectedNoteId(wasDragging.id);
          onClose();
        } else if (wasDragging.kind === 'tag') {
          setActiveTag(wasDragging.label.replace(/^#/, ''));
          onClose();
        }
      } else {
        // Stay pinned briefly, then relax back into the simulation.
        wasDragging.pinnedUntil = performance.now() + 500;
        alphaRef.current = Math.max(alphaRef.current, 0.3);
      }
    }
    wakeRef.current();
  };

  const handleMouseLeave = () => {
    if (draggingNodeRef.current || isPanningRef.current) return;
    if (hoveredRef.current) {
      hoveredRef.current = null;
      setHoveredNode(null);
      wakeRef.current();
    }
  };

  const handleDoubleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const { x, y } = toWorldCoords(e.clientX, e.clientY);
    if (!findNodeAt(x, y)) {
      fitToView(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-sm p-4 select-none"
      onClick={onClose}
    >
      <div
        className="bg-[#f7f6f3] dark:bg-[#1a1a1c] rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 w-full max-w-5xl h-[82vh] flex flex-col overflow-hidden relative"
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
                Click to open · Drag to rearrange · Double-click or R to fit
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
                fitAfterSyncRef.current = true;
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
            onMouseLeave={handleMouseLeave}
            onDoubleClick={handleDoubleClick}
            className={`w-full h-full block ${hoveredNode ? 'cursor-pointer' : 'cursor-grab active:cursor-grabbing'}`}
          />

          {/* Minimal legend */}
          <div className="absolute bottom-3 left-4 flex items-center gap-3 text-[10px] text-slate-500/80 dark:text-neutral-500 select-none pointer-events-none">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#6b6b75] dark:bg-[#a8a8b3]" />
              note
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E8A33A]" />
              tag
            </span>
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full border border-red-500/70" />
              locked
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
