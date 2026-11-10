import React, { useRef, useState, useEffect, useCallback } from 'react';
import {
  PenTool,
  Highlighter,
  Eraser,
  Undo2,
  Redo2,
  Trash2,
  Check,
  X,
  Palette,
  Circle,
  Pencil,
  Calculator,
  Sparkles,
} from 'lucide-react';

interface DrawingCanvasModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (dataUrl: string) => void;
  initialDataUrl?: string;
}

type ToolType = 'pen' | 'pencil' | 'highlighter' | 'eraser';

interface Point {
  x: number;
  y: number;
  pressure: number;
}

const PALETTE_COLORS = [
  { name: 'Graphite', hex: '#1C1C1E' },
  { name: 'Apple Amber', hex: '#EAA836' },
  { name: 'Blue', hex: '#007AFF' },
  { name: 'Red', hex: '#FF3B30' },
  { name: 'Emerald', hex: '#34C759' },
  { name: 'Purple', hex: '#AF52DE' },
  { name: 'Orange', hex: '#FF9500' },
  { name: 'White', hex: '#FFFFFF' },
];

export const DrawingCanvasModal: React.FC<DrawingCanvasModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialDataUrl,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<Point | null>(null);

  const [activeTool, setActiveTool] = useState<ToolType>('pen');
  const [currentColor, setCurrentColor] = useState<string>('#1C1C1E');
  const [baseWidth, setBaseWidth] = useState<number>(3);
  const [mathInputOpen, setMathInputOpen] = useState(false);
  const [mathExpr, setMathExpr] = useState('25 * 4 =');

  const insertMathToInk = (equation: string) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Calculate result if equation has '='
    let fullText = equation;
    if (equation.includes('=')) {
      const parts = equation.split('=');
      const clean = parts[0].replace(/×/g, '*').replace(/÷/g, '/').replace(/[^0-9+\-*/().]/g, '');
      try {
        // eslint-disable-next-line no-new-func
        const res = Function(`"use strict"; return (${clean});`)();
        if (typeof res === 'number' && !isNaN(res)) {
          fullText = `${equation.trim()} ${res}`;
        }
      } catch {}
    }

    ctx.save();
    ctx.font = 'bold 24px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillStyle = currentColor === '#FFFFFF' ? '#1C1C1E' : currentColor;
    ctx.fillText(fullText, 40, 80);
    ctx.restore();
    saveSnapshot();
    setMathInputOpen(false);
  };

  // Undo/Redo stacks (ImageData)
  const [undoStack, setUndoStack] = useState<ImageData[]>([]);
  const [redoStack, setRedoStack] = useState<ImageData[]>([]);

  // Push state to undo stack
  const saveSnapshot = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const snapshot = ctx.getImageData(0, 0, canvas.width, canvas.height);
    setUndoStack(prev => [...prev.slice(-15), snapshot]);
    setRedoStack([]);
  }, []);

  // Initialize canvas
  useEffect(() => {
    if (!isOpen) return;

    const timer = setTimeout(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Handle high-DPI retina display
      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);

      // White paper canvas background
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, rect.width, rect.height);

      if (initialDataUrl) {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, rect.width, rect.height);
          saveSnapshot();
        };
        img.src = initialDataUrl;
      } else {
        saveSnapshot();
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [isOpen, initialDataUrl, saveSnapshot]);

  if (!isOpen) return null;

  // Pointer event handlers with Lenovo Stylus pressure support
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = e.pressure > 0 ? e.pressure : 0.5;

    isDrawingRef.current = true;
    lastPointRef.current = { x, y, pressure };

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw initial dot
    ctx.beginPath();
    ctx.arc(x, y, (baseWidth * pressure) / 2, 0, Math.PI * 2);
    ctx.fillStyle = activeTool === 'eraser' ? '#FFFFFF' : currentColor;
    ctx.fill();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !lastPointRef.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pressure = e.pressure > 0 ? e.pressure : 0.5;

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (activeTool === 'eraser') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = baseWidth * 4;
      ctx.globalAlpha = 1.0;
    } else if (activeTool === 'highlighter') {
      ctx.strokeStyle = currentColor;
      ctx.lineWidth = baseWidth * 5;
      ctx.globalAlpha = 0.35; // translucent highlighter feel
    } else if (activeTool === 'pencil') {
      ctx.strokeStyle = currentColor;
      ctx.lineWidth = Math.max(1, baseWidth * (0.3 + pressure * 0.7));
      ctx.globalAlpha = 0.75;
    } else {
      // Pen (Stylus pressure-sensitive)
      ctx.strokeStyle = currentColor;
      ctx.lineWidth = Math.max(1, baseWidth * (0.4 + pressure * 1.2));
      ctx.globalAlpha = 1.0;
    }

    ctx.beginPath();
    ctx.moveTo(lastPointRef.current.x, lastPointRef.current.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    ctx.restore();

    lastPointRef.current = { x, y, pressure };
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isDrawingRef.current) {
      isDrawingRef.current = false;
      lastPointRef.current = null;
      try {
        canvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {}
      saveSnapshot();
    }
  };

  const handleUndo = () => {
    if (undoStack.length <= 1) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const current = undoStack[undoStack.length - 1];
    const previous = undoStack[undoStack.length - 2];

    setRedoStack(prev => [...prev, current]);
    setUndoStack(prev => prev.slice(0, -1));

    ctx.putImageData(previous, 0, 0);
  };

  const handleRedo = () => {
    if (redoStack.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const next = redoStack[redoStack.length - 1];
    setRedoStack(prev => prev.slice(0, -1));
    setUndoStack(prev => [...prev, next]);

    ctx.putImageData(next, 0, 0);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    saveSnapshot();
  };

  const handleSave = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL('image/png');
    onSave(dataUrl);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 select-none">
      <div
        className="bg-[#F6F6F6] dark:bg-[#202022] rounded-2xl shadow-2xl border border-black/10 dark:border-white/10 w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150"
        onClick={e => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="h-12 px-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between bg-white dark:bg-[#28282A] shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#EAA836]" />
            <h3 className="text-xs font-bold text-slate-800 dark:text-neutral-100">
              Apple Notes Markup &amp; Stylus Canvas
            </h3>
            <span className="text-[11px] text-slate-400 dark:text-neutral-400 hidden sm:inline">
              · Lenovo Stylus &amp; Pen Pressure Enabled
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleUndo}
              disabled={undoStack.length <= 1}
              title="Undo (Ctrl+Z)"
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleRedo}
              disabled={redoStack.length === 0}
              title="Redo"
              className="p-1.5 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-slate-600 dark:text-neutral-300 disabled:opacity-30 disabled:pointer-events-none transition-colors"
            >
              <Redo2 className="w-4 h-4" />
            </button>
            <button
              onClick={handleClear}
              title="Clear Drawing"
              className="p-1.5 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/40 text-red-500 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>

            <button
              onClick={() => setMathInputOpen(prev => !prev)}
              title="Ink to Math / Convert Equation"
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-600 dark:text-blue-400 font-semibold text-xs transition-colors hover:bg-blue-100 dark:hover:bg-blue-900/50"
            >
              <Calculator className="w-3.5 h-3.5" />
              <span>Ink to Math</span>
            </button>

            <div className="w-[1px] h-4 bg-black/10 dark:border-white/10 mx-1" />

            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-neutral-300 hover:bg-black/5 dark:hover:bg-white/10 rounded-lg transition-colors"
            >
              Cancel
            </button>

            <button
              onClick={handleSave}
              className="flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold bg-[#EAA836] hover:bg-[#D89626] text-white rounded-lg shadow-xs transition-colors"
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
              <span>Done</span>
            </button>
          </div>
        </div>

        {/* Canvas Area with smooth Apple Notes textured border */}
        <div className="flex-1 p-4 bg-[#EBEBF0] dark:bg-[#18181A] flex items-center justify-center overflow-hidden relative">
          {mathInputOpen && (
            <div className="absolute top-6 left-6 z-30 bg-white dark:bg-[#2C2C2E] border border-black/10 dark:border-white/10 shadow-2xl rounded-2xl p-4 w-80 space-y-3 animate-in fade-in zoom-in-95">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800 dark:text-neutral-100">
                  <Calculator className="w-4 h-4 text-blue-500" />
                  <span>Ink to Math Notes</span>
                </div>
                <button
                  onClick={() => setMathInputOpen(false)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-neutral-200"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-normal">
                Type an arithmetic formula ending with '=' (e.g. <span className="font-mono">150 * 1.2 =</span> or <span className="font-mono">3.14 * 10^2 =</span>) to stamp handwritten math directly onto the drawing canvas.
              </p>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={mathExpr}
                  onChange={e => setMathExpr(e.target.value)}
                  placeholder="e.g. 48 * 12 ="
                  className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-black/10 dark:border-white/10 bg-black/5 dark:bg-white/5 outline-none font-mono"
                  onKeyDown={e => {
                    if (e.key === 'Enter') {
                      insertMathToInk(mathExpr);
                    }
                  }}
                />
                <button
                  onClick={() => insertMathToInk(mathExpr)}
                  className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg shadow-xs"
                >
                  Solve &amp; Ink
                </button>
              </div>
            </div>
          )}

          <div className="w-full h-full bg-white rounded-xl shadow-md border border-black/10 overflow-hidden relative cursor-crosshair">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              style={{ touchAction: 'none' }}
              className="w-full h-full block"
            />
          </div>
        </div>

        {/* Bottom Floating Apple Notes Tool Palette */}
        <div className="p-3 bg-white dark:bg-[#28282A] border-t border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          {/* Tool selector */}
          <div className="flex items-center gap-1 bg-black/5 dark:bg-white/5 p-1 rounded-xl">
            <button
              onClick={() => setActiveTool('pen')}
              title="Pen (Fine pressure)"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTool === 'pen'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900'
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span>Pen</span>
            </button>

            <button
              onClick={() => setActiveTool('pencil')}
              title="Pencil (Textured sketch)"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTool === 'pencil'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900'
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Pencil</span>
            </button>

            <button
              onClick={() => setActiveTool('highlighter')}
              title="Highlighter (Chisel marker)"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTool === 'highlighter'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900'
              }`}
            >
              <Highlighter className="w-3.5 h-3.5" />
              <span>Highlighter</span>
            </button>

            <button
              onClick={() => setActiveTool('eraser')}
              title="Eraser"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                activeTool === 'eraser'
                  ? 'bg-white dark:bg-[#3A3A3C] text-slate-900 dark:text-white shadow-xs font-semibold'
                  : 'text-slate-600 dark:text-neutral-400 hover:text-slate-900'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Eraser</span>
            </button>
          </div>

          {/* Stroke Width Selector */}
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-slate-400 font-medium">Size:</span>
            {[2, 4, 8].map(size => (
              <button
                key={size}
                onClick={() => setBaseWidth(size)}
                className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                  baseWidth === size
                    ? 'bg-[#EAA836]/20 text-[#EAA836] font-bold border border-[#EAA836]/40'
                    : 'hover:bg-black/5 dark:hover:bg-white/5 text-slate-500'
                }`}
              >
                <span
                  className="rounded-full bg-current"
                  style={{ width: `${Math.max(3, size)}px`, height: `${Math.max(3, size)}px` }}
                />
              </button>
            ))}
          </div>

          {/* Color Palette */}
          {activeTool !== 'eraser' && (
            <div className="flex items-center gap-1.5">
              {PALETTE_COLORS.map(c => {
                const isSelected = currentColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    onClick={() => setCurrentColor(c.hex)}
                    title={c.name}
                    className={`w-6 h-6 rounded-full border transition-transform ${
                      isSelected
                        ? 'scale-125 border-[#EAA836] shadow-sm ring-2 ring-[#EAA836]/30'
                        : 'border-black/20 hover:scale-110'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
