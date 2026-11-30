import { ArrowUpRight, BookOpen, Compass, GraduationCap, Headphones, Mic, Newspaper, Video } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext.tsx';

export interface KnowledgeBranchNode {
  id: 'news' | 'research' | 'books' | 'videos' | 'audio' | 'conversations';
  label: string;
  tagline: string;
  route: string;
  xRatio: number;
  yRatio: number;
  zDepth: number;
}

export const KNOWLEDGE_BRANCHES: readonly KnowledgeBranchNode[] = [
  {
    id: 'conversations',
    label: 'Conversations',
    tagline: 'Voice-first dialogues, guided lessons & quizzes',
    route: '/voice',
    xRatio: 0,
    yRatio: -0.78,
    zDepth: 0.25,
  },
  {
    id: 'research',
    label: 'Research',
    tagline: 'OpenAlex, Crossref & Semantic Scholar papers',
    route: '/explore?focus=research',
    xRatio: -0.58,
    yRatio: -0.54,
    zDepth: 0.4,
  },
  {
    id: 'news',
    label: 'News',
    tagline: 'Live RSS headlines & editorial briefings',
    route: '/news',
    xRatio: 0.62,
    yRatio: -0.48,
    zDepth: -0.2,
  },
  {
    id: 'books',
    label: 'Books',
    tagline: 'Google Books & Internet Archive monographs',
    route: '/explore?focus=books',
    xRatio: -0.74,
    yRatio: -0.16,
    zDepth: -0.35,
  },
  {
    id: 'videos',
    label: 'Videos',
    tagline: 'Curated YouTube lectures & visual explainers',
    route: '/explore?focus=videos',
    xRatio: 0.72,
    yRatio: -0.1,
    zDepth: 0.35,
  },
  {
    id: 'audio',
    label: 'Audio',
    tagline: 'Hands-free SpeechSynthesis & listen queues',
    route: '/listen',
    xRatio: -0.28,
    yRatio: -0.28,
    zDepth: 0.55,
  },
];

interface BranchSegment {
  x1: number;
  y1: number;
  z1: number;
  x2: number;
  y2: number;
  z2: number;
  width: number;
  depthLevel: number;
}

function buildTreeSegments(): BranchSegment[] {
  const segments: BranchSegment[] = [
    // Root trunk
    { x1: 0, y1: 0.92, z1: 0, x2: 0, y2: 0.42, z2: 0, width: 9, depthLevel: 0 },
    { x1: 0, y1: 0.42, z1: 0, x2: -0.04, y2: 0.04, z2: 0.06, width: 6.5, depthLevel: 1 },
    // Crown spire -> Conversations
    { x1: -0.04, y1: 0.04, z1: 0.06, x2: 0, y2: -0.44, z2: 0.14, width: 4.2, depthLevel: 2 },
    { x1: 0, y1: -0.44, z1: 0.14, x2: 0, y2: -0.78, z2: 0.25, width: 2.4, depthLevel: 3 },
    // Left major bough -> Research & Books
    { x1: -0.03, y1: 0.12, z1: 0.04, x2: -0.36, y2: -0.22, z2: 0.18, width: 4.5, depthLevel: 2 },
    { x1: -0.36, y1: -0.22, z1: 0.18, x2: -0.58, y2: -0.54, z2: 0.4, width: 2.5, depthLevel: 3 },
    { x1: -0.36, y1: -0.22, z1: 0.18, x2: -0.74, y2: -0.16, z2: -0.35, width: 2.2, depthLevel: 3 },
    // Right major bough -> News & Videos
    { x1: -0.01, y1: 0.16, z1: 0.02, x2: 0.36, y2: -0.18, z2: -0.08, width: 4.5, depthLevel: 2 },
    { x1: 0.36, y1: -0.18, z1: -0.08, x2: 0.62, y2: -0.48, z2: -0.2, width: 2.5, depthLevel: 3 },
    { x1: 0.36, y1: -0.18, z1: -0.08, x2: 0.72, y2: -0.1, z2: 0.35, width: 2.2, depthLevel: 3 },
    // Inner bough -> Audio
    { x1: -0.03, y1: 0.04, z1: 0.06, x2: -0.28, y2: -0.28, z2: 0.55, width: 2.4, depthLevel: 3 },
    // Organic sub-twigs for botanical silhouette
    { x1: -0.36, y1: -0.22, z1: 0.18, x2: -0.22, y2: -0.62, z2: -0.12, width: 1.4, depthLevel: 4 },
    { x1: 0.36, y1: -0.18, z1: -0.08, x2: 0.26, y2: -0.64, z2: 0.22, width: 1.4, depthLevel: 4 },
    { x1: 0, y1: -0.44, z1: 0.14, x2: -0.32, y2: -0.7, z2: 0.08, width: 1.2, depthLevel: 4 },
    { x1: 0, y1: -0.44, z1: 0.14, x2: 0.34, y2: -0.68, z2: -0.16, width: 1.2, depthLevel: 4 },
  ];
  return segments;
}

const TREE_SEGMENTS = buildTreeSegments();

interface AmbientParticle {
  baseX: number;
  baseY: number;
  baseZ: number;
  speed: number;
  phase: number;
  size: number;
  warm: boolean;
}

const PARTICLES: AmbientParticle[] = Array.from({ length: 28 }, (_, i) => ({
  baseX: Math.sin(i * 2.399) * (0.28 + (i % 5) * 0.13),
  baseY: -0.82 + (i % 7) * 0.13,
  baseZ: Math.cos(i * 1.7) * 0.55,
  speed: 0.45 + (i % 4) * 0.18,
  phase: i * 0.85,
  size: 1.6 + (i % 3) * 0.9,
  warm: i % 3 === 0,
}));

function getBranchIcon(id: KnowledgeBranchNode['id']) {
  switch (id) {
    case 'news':
      return Newspaper;
    case 'research':
      return GraduationCap;
    case 'books':
      return BookOpen;
    case 'videos':
      return Video;
    case 'audio':
      return Headphones;
    case 'conversations':
      return Mic;
    default:
      return Compass;
  }
}

interface KnowledgeTreeVisualProps {
  voiceActive?: boolean;
}

export function KnowledgeTreeVisual({ voiceActive = false }: KnowledgeTreeVisualProps) {
  const { resolvedTheme } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ targetX: 0, targetY: 0, curX: 0, curY: 0 });
  const [selectedBranchId, setSelectedBranchId] =
    useState<KnowledgeBranchNode['id']>('conversations');
  const [useCanvas, setUseCanvas] = useState(false);

  const selectedBranch =
    KNOWLEDGE_BRANCHES.find((b) => b.id === selectedBranchId) ?? KNOWLEDGE_BRANCHES[0];

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setUseCanvas(true);
    const reducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let time = 0;

    const project = (
      x: number,
      y: number,
      z: number,
      width: number,
      height: number,
      yaw: number,
      pitch: number
    ) => {
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const rx = x * cosY - z * sinY;
      const rz = x * sinY + z * cosY;

      const cosP = Math.cos(pitch);
      const sinP = Math.sin(pitch);
      const ry = y * cosP - rz * sinP;
      const rz2 = y * sinP + rz * cosP;

      const focal = 2.65;
      const scale = focal / (focal - rz2);
      const half = Math.min(width, height) * 0.44;
      return {
        sx: width * 0.5 + rx * half * scale,
        sy: height * 0.54 + ry * half * scale,
        depth: rz2,
        scale,
      };
    };

    const drawFrame = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(280, Math.round(rect.width));
      const h = Math.max(280, Math.round(rect.height));

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);

      const isDark = resolvedTheme === 'dark';
      pointerRef.current.curX += (pointerRef.current.targetX - pointerRef.current.curX) * 0.08;
      pointerRef.current.curY += (pointerRef.current.targetY - pointerRef.current.curY) * 0.08;

      const autoOrbit = reducedMotion ? 0 : Math.sin(time * 0.35) * 0.14;
      const yaw = autoOrbit + pointerRef.current.curX * 0.28;
      const pitch = pointerRef.current.curY * 0.14;
      const pulse = reducedMotion ? 1 : 0.9 + Math.sin(time * (voiceActive ? 3.2 : 1.4)) * 0.1;

      // Subtle canopy aura glow
      const glow = ctx.createRadialGradient(w * 0.5, h * 0.38, 12, w * 0.5, h * 0.42, w * 0.46);
      if (isDark) {
        glow.addColorStop(0, voiceActive ? 'rgba(233, 185, 101, 0.20)' : 'rgba(142, 183, 154, 0.22)');
        glow.addColorStop(0.55, 'rgba(35, 72, 60, 0.16)');
        glow.addColorStop(1, 'rgba(20, 25, 22, 0)');
      } else {
        glow.addColorStop(0, voiceActive ? 'rgba(233, 185, 101, 0.26)' : 'rgba(84, 125, 104, 0.18)');
        glow.addColorStop(0.6, 'rgba(229, 238, 231, 0.28)');
        glow.addColorStop(1, 'rgba(250, 248, 243, 0)');
      }
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);

      // Subtle ground root ring
      const basePt = project(0, 0.92, 0, w, h, yaw, pitch);
      ctx.beginPath();
      ctx.ellipse(basePt.sx, basePt.sy + 4, w * 0.22, 10, 0, 0, Math.PI * 2);
      ctx.strokeStyle = isDark ? 'rgba(168, 201, 177, 0.16)' : 'rgba(35, 72, 60, 0.14)';
      ctx.lineWidth = 1.25;
      ctx.stroke();

      // Depth-sorted 3D tree branches
      const projectedSegs = TREE_SEGMENTS.map((seg) => {
        const p1 = project(seg.x1, seg.y1, seg.z1, w, h, yaw, pitch);
        const p2 = project(seg.x2, seg.y2, seg.z2, w, h, yaw, pitch);
        return { seg, p1, p2, avgDepth: (p1.depth + p2.depth) * 0.5 };
      }).sort((a, b) => a.avgDepth - b.avgDepth);

      ctx.lineCap = 'round';
      for (const { seg, p1, p2 } of projectedSegs) {
        const grad = ctx.createLinearGradient(p1.sx, p1.sy, p2.sx, p2.sy);
        if (isDark) {
          grad.addColorStop(0, '#547D68');
          grad.addColorStop(1, seg.depthLevel >= 3 ? '#A8C9B1' : '#8EB79A');
        } else {
          grad.addColorStop(0, '#23483C');
          grad.addColorStop(1, seg.depthLevel >= 3 ? '#547D68' : '#325E4E');
        }
        ctx.strokeStyle = grad;
        ctx.lineWidth = Math.max(1.2, seg.width * ((p1.scale + p2.scale) * 0.5));
        ctx.beginPath();
        ctx.moveTo(p1.sx, p1.sy);
        ctx.lineTo(p2.sx, p2.sy);
        ctx.stroke();
      }

      // Luminous knowledge particles drifting gently around the canopy
      for (const p of PARTICLES) {
        const floatY = reducedMotion ? p.baseY : p.baseY + Math.sin(time * p.speed + p.phase) * 0.04;
        const floatX = reducedMotion ? p.baseX : p.baseX + Math.cos(time * p.speed * 0.8 + p.phase) * 0.03;
        const pt = project(floatX, floatY, p.baseZ, w, h, yaw, pitch);
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, p.size * pt.scale * (voiceActive ? 1.15 : 1), 0, Math.PI * 2);
        ctx.fillStyle = p.warm
          ? isDark
            ? 'rgba(233, 185, 101, 0.65)'
            : 'rgba(217, 154, 48, 0.55)'
          : isDark
            ? 'rgba(168, 201, 177, 0.55)'
            : 'rgba(84, 125, 104, 0.45)';
        ctx.fill();
      }

      // 6 Branch Leaf Nodes
      const projectedNodes = KNOWLEDGE_BRANCHES.map((branch) => {
        const pt = project(branch.xRatio, branch.yRatio, branch.zDepth, w, h, yaw, pitch);
        return { branch, pt };
      }).sort((a, b) => a.pt.depth - b.pt.depth);

      for (const { branch, pt } of projectedNodes) {
        const isSelected = branch.id === selectedBranchId;
        const radius = (isSelected ? 10.5 : 7.5) * pt.scale * (isSelected ? pulse : 1);

        // Soft halo
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, radius * 2.05, 0, Math.PI * 2);
        ctx.fillStyle = isSelected
          ? isDark
            ? 'rgba(233, 185, 101, 0.24)'
            : 'rgba(233, 185, 101, 0.34)'
          : isDark
            ? 'rgba(168, 201, 177, 0.16)'
            : 'rgba(84, 125, 104, 0.16)';
        ctx.fill();

        // Core node
        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, radius, 0, Math.PI * 2);
        ctx.fillStyle = isSelected
          ? '#E9B965'
          : isDark
            ? '#A8C9B1'
            : '#23483C';
        ctx.fill();
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = isDark ? '#141916' : '#FAF8F3';
        ctx.stroke();

        // Crisp node label
        ctx.font = `${isSelected ? 600 : 500} 11px ui-sans-serif, system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = isDark ? '#F1F3EF' : '#242822';
        ctx.fillText(branch.label, pt.sx, pt.sy - radius - 8);
      }

      if (!reducedMotion) {
        time += 0.016;
        rafId = window.requestAnimationFrame(drawFrame);
      }
    };

    drawFrame();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [resolvedTheme, selectedBranchId, voiceActive]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    pointerRef.current.targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    pointerRef.current.targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
  };

  const handlePointerLeave = () => {
    pointerRef.current.targetX = 0;
    pointerRef.current.targetY = 0;
  };

  const ActiveIcon = getBranchIcon(selectedBranch.id);

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative rounded-2xl border border-[#E5E3DA] dark:border-[#344239] bg-white/90 dark:bg-[#1D2520] p-4 sm:p-5 shadow-md overflow-hidden"
      aria-label="Interactive ELIO Tree of Knowledge"
    >
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#E5E3DA]/80 dark:border-[#344239]">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#547D68] dark:text-[#8EB79A]">
          Tree of Knowledge
        </span>
        <span className="text-[11px] text-[#777970] dark:text-[#B0B9B1]">
          {voiceActive ? 'Voice pulse active' : '6 live branches'}
        </span>
      </div>

      {/* 3D Canvas stage with crisp static SVG fallback for SSR / no-canvas */}
      <div className="relative h-64 sm:h-72 w-full my-2">
        <canvas
          ref={canvasRef}
          aria-hidden="true"
          className={`w-full h-full block ${useCanvas ? 'opacity-100' : 'opacity-0'}`}
        />

        {!useCanvas && (
          <svg
            viewBox="0 0 360 280"
            className="w-full h-full"
            role="img"
            aria-label="Stylized Tree of Knowledge connecting Conversations, Research, News, Books, Videos, and Audio"
          >
            <g
              stroke="currentColor"
              className="text-[#23483C] dark:text-[#8EB79A]"
              strokeLinecap="round"
              fill="none"
            >
              <path d="M180 256 L180 175 L176 125 L180 48" strokeWidth="6" />
              <path d="M177 148 Q135 122 92 78" strokeWidth="4" />
              <path d="M135 122 Q98 124 68 148" strokeWidth="2.8" />
              <path d="M179 154 Q225 128 272 86" strokeWidth="4" />
              <path d="M225 128 Q265 130 294 156" strokeWidth="2.8" />
              <path d="M176 125 Q150 110 132 104" strokeWidth="2.5" />
            </g>
            {[
              { cx: 180, cy: 48, label: 'Conversations' },
              { cx: 92, cy: 78, label: 'Research' },
              { cx: 272, cy: 86, label: 'News' },
              { cx: 68, cy: 148, label: 'Books' },
              { cx: 294, cy: 156, label: 'Videos' },
              { cx: 132, cy: 104, label: 'Audio' },
            ].map((node) => (
              <g key={node.label}>
                <circle cx={node.cx} cy={node.cy} r="7" fill="#E9B965" />
                <text
                  x={node.cx}
                  y={node.cy - 12}
                  textAnchor="middle"
                  className="fill-[#242822] dark:fill-[#F1F3EF] text-[10px] font-medium"
                >
                  {node.label}
                </text>
              </g>
            ))}
          </svg>
        )}
      </div>

      {/* Interactive Branch Selector + Active Branch Detail */}
      <div className="space-y-3 pt-2 border-t border-[#E5E3DA]/80 dark:border-[#344239]">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Knowledge tree branches">
          {KNOWLEDGE_BRANCHES.map((branch) => {
            const active = branch.id === selectedBranchId;
            return (
              <button
                key={branch.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedBranchId(branch.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                  active
                    ? 'bg-[#23483C] text-white dark:bg-[#A8C9B1] dark:text-[#141916]'
                    : 'bg-[#FAF8F3] dark:bg-[#141916] text-[#777970] dark:text-[#B0B9B1] hover:text-[#242822] dark:hover:text-[#F1F3EF]'
                }`}
              >
                {branch.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-3 rounded-xl bg-[#FAF8F3] dark:bg-[#141916] border border-[#E5E3DA] dark:border-[#344239] px-3.5 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <ActiveIcon
              className="w-4 h-4 text-[#547D68] dark:text-[#8EB79A] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#242822] dark:text-[#F1F3EF] truncate">
                {selectedBranch.label}
              </p>
              <p className="text-[11px] text-[#777970] dark:text-[#B0B9B1] truncate">
                {selectedBranch.tagline}
              </p>
            </div>
          </div>

          <Link
            to={selectedBranch.route}
            className="min-h-[34px] px-2.5 rounded-lg text-xs font-semibold text-[#23483C] dark:text-[#A8C9B1] hover:bg-[#E5EEE7] dark:hover:bg-[#26312A] inline-flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
          >
            <span>Open</span>
            <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  );
}
