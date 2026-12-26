'use client';

import React, { useId } from 'react';

/**
 * SPURA Isometric 2.5D SVG Scene Engine
 *
 * Pure inline SVG + GPU-composited CSS transform/opacity transitions (zero WebGL / Canvas).
 * Uses a crisp 2:1 isometric projection over an infinite-feeling diamond floor grid,
 * tactile 3-face isometric blocks (with physical Z-axis lift + ground shadow pads),
 * hatched sliding-window tracks, dashed null floor pads, directed isometric edges,
 * and in-scene floating callout tags.
 */

export const ISO_TW = 28; // half-tile width in px
export const ISO_TH = 14; // half-tile height in px (exact 2:1 ratio)

export type IsoTone =
  | 'neutral'
  | 'active'
  | 'accent'
  | 'matched'
  | 'visited'
  | 'muted'
  | 'dimmed'
  | 'water'
  | 'danger';

export interface IsoPoint2D {
  x: number;
  y: number;
}

export function isoProject(
  gx: number,
  gy: number,
  gz = 0,
  originX = 320,
  originY = 120,
  tw = ISO_TW,
  th = ISO_TH,
): IsoPoint2D {
  return {
    x: Number((originX + (gx - gy) * tw).toFixed(2)),
    y: Number((originY + (gx + gy) * th - gz).toFixed(2)),
  };
}

function pts(points: IsoPoint2D[]): string {
  return points.map((p) => `${p.x},${p.y}`).join(' ');
}

export interface IsoBlockActor {
  id: string;
  gx: number;
  gy: number;
  w?: number;
  d?: number;
  height?: number;
  lift?: number;
  tone?: IsoTone;
  label: string;
  subLabel?: string;
  pointerLabels?: string[];
  callout?: string;
  calloutTone?: 'accent' | 'emerald' | 'dark' | 'rose';
}

export interface IsoPadActor {
  id: string;
  gx: number;
  gy: number;
  w?: number;
  d?: number;
  tone?: 'accent' | 'neutral' | 'emerald' | 'rose';
  dashed?: boolean;
  label?: string;
  callout?: string;
}

export interface IsoTrackActor {
  id: string;
  gx: number;
  gy: number;
  w: number;
  d: number;
  tone?: 'accent' | 'emerald' | 'neutral';
  label?: string;
}

export interface IsoEdgeActor {
  id: string;
  from: { gx: number; gy: number; gz?: number };
  to: { gx: number; gy: number; gz?: number };
  state?: 'neutral' | 'active' | 'chosen' | 'skipped' | 'dashed';
  directed?: boolean;
  label?: string;
}

export interface IsoCalloutActor {
  id: string;
  gx: number;
  gy: number;
  gz?: number;
  text: string;
  tone?: 'accent' | 'emerald' | 'dark' | 'rose';
  offsetY?: number;
}

export interface IsoSceneSpec {
  blocks?: IsoBlockActor[];
  pads?: IsoPadActor[];
  tracks?: IsoTrackActor[];
  edges?: IsoEdgeActor[];
  callouts?: IsoCalloutActor[];
  originX?: number;
  originY?: number;
  viewWidth?: number;
  viewHeight?: number;
  tileWidth?: number;
  tileHeight?: number;
  caption?: string;
  ariaLabel?: string;
}

interface TonePalette {
  top: string;
  left: string;
  rightFill: string;
  stroke: string;
  text: string;
  subText: string;
  opacity: number;
}

function getTonePalette(tone: IsoTone, uid: string): TonePalette {
  switch (tone) {
    case 'active':
    case 'accent':
      return {
        top: 'var(--iso-active-top, #FDE68A)',
        left: 'var(--iso-active-left, #D97706)',
        rightFill: `url(#${uid}-hatch-accent)`,
        stroke: 'var(--iso-active-stroke, #B45309)',
        text: '#0C0A09',
        subText: 'var(--iso-subtext-strong, #D97706)',
        opacity: 1,
      };
    case 'matched':
      return {
        top: 'var(--iso-match-top, #A7F3D0)',
        left: 'var(--iso-match-left, #059669)',
        rightFill: `url(#${uid}-hatch-emerald)`,
        stroke: 'var(--iso-match-stroke, #047857)',
        text: '#052E16',
        subText: '#059669',
        opacity: 1,
      };
    case 'visited':
      return {
        top: 'var(--iso-visited-top, #FEF3C7)',
        left: 'var(--iso-visited-left, #44403C)',
        rightFill: `url(#${uid}-hatch-soft)`,
        stroke: 'var(--iso-visited-stroke, #78716C)',
        text: '#1C1917',
        subText: 'var(--iso-subtext, #78716C)',
        opacity: 0.94,
      };
    case 'water':
      return {
        top: 'rgba(56, 189, 248, 0.45)',
        left: 'rgba(14, 165, 233, 0.58)',
        rightFill: 'rgba(2, 132, 199, 0.42)',
        stroke: '#0284C7',
        text: '#E0F2FE',
        subText: '#38BDF8',
        opacity: 0.92,
      };
    case 'danger':
      return {
        top: '#FECDD3',
        left: '#E11D48',
        rightFill: `url(#${uid}-hatch-rose)`,
        stroke: '#BE123C',
        text: '#4C0519',
        subText: '#E11D48',
        opacity: 1,
      };
    case 'muted':
      return {
        top: 'var(--iso-muted-top, #E7E5E4)',
        left: 'var(--iso-muted-left, #78716C)',
        rightFill: 'var(--iso-muted-right, #A8A29E)',
        stroke: 'var(--iso-muted-stroke, #A8A29E)',
        text: 'var(--iso-muted-text, #57534E)',
        subText: 'var(--iso-subtext, #A8A29E)',
        opacity: 0.58,
      };
    case 'dimmed':
      return {
        top: 'var(--iso-muted-top, #E7E5E4)',
        left: 'var(--iso-muted-left, #78716C)',
        rightFill: 'var(--iso-muted-right, #A8A29E)',
        stroke: 'var(--iso-muted-stroke, #A8A29E)',
        text: 'var(--iso-muted-text, #57534E)',
        subText: 'var(--iso-subtext, #A8A29E)',
        opacity: 0.28,
      };
    case 'neutral':
    default:
      return {
        top: 'var(--iso-neutral-top, #FFFDF9)',
        left: 'var(--iso-neutral-left, #292524)',
        rightFill: `url(#${uid}-hatch-neutral)`,
        stroke: 'var(--iso-neutral-stroke, #1C1917)',
        text: 'var(--iso-neutral-text, #1C1917)',
        subText: 'var(--iso-subtext, #78716C)',
        opacity: 1,
      };
  }
}

function getCalloutColors(tone: 'accent' | 'emerald' | 'dark' | 'rose' = 'accent') {
  switch (tone) {
    case 'emerald':
      return { bg: '#059669', border: '#34D399', text: '#FFFFFF', dot: '#10B981' };
    case 'rose':
      return { bg: '#E11D48', border: '#FB7185', text: '#FFFFFF', dot: '#F43F5E' };
    case 'dark':
      return { bg: '#1C1917', border: '#57534E', text: '#FAFAF9', dot: '#F59E0B' };
    case 'accent':
    default:
      return { bg: '#D97706', border: '#FBBF24', text: '#FFFBEB', dot: '#F59E0B' };
  }
}

/**
 * Computes an automatic bounding viewBox around all actors in the scene so diagrams
 * never clip, never feel cramped, and always center gracefully on desktop & mobile.
 */
function computeSceneBounds(spec: IsoSceneSpec) {
  const tw = spec.tileWidth ?? ISO_TW;
  const th = spec.tileHeight ?? ISO_TH;
  const ox = spec.originX ?? 320;
  const oy = spec.originY ?? 130;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  const include = (p: IsoPoint2D, padX = 36, padY = 34) => {
    minX = Math.min(minX, p.x - padX);
    maxX = Math.max(maxX, p.x + padX);
    minY = Math.min(minY, p.y - padY);
    maxY = Math.max(maxY, p.y + padY);
  };

  for (const b of spec.blocks ?? []) {
    const w = b.w ?? 0.86;
    const d = b.d ?? 0.86;
    const h = b.height ?? 22;
    const lift = b.lift ?? 0;
    include(isoProject(b.gx, b.gy, h + lift, ox, oy, tw, th), 48, b.callout || b.pointerLabels?.length ? 76 : 36);
    include(isoProject(b.gx + w, b.gy, 0, ox, oy, tw, th), 48, 32);
    include(isoProject(b.gx, b.gy + d, 0, ox, oy, tw, th), 48, 32);
    include(isoProject(b.gx + w, b.gy + d, 0, ox, oy, tw, th), 48, b.subLabel ? 42 : 28);
  }

  for (const p of spec.pads ?? []) {
    const w = p.w ?? 0.86;
    const d = p.d ?? 0.86;
    include(isoProject(p.gx, p.gy, 0, ox, oy, tw, th), 52, p.callout ? 68 : 28);
    include(isoProject(p.gx + w, p.gy + d, 0, ox, oy, tw, th), 52, 32);
  }

  for (const t of spec.tracks ?? []) {
    include(isoProject(t.gx, t.gy, 0, ox, oy, tw, th), 44, 26);
    include(isoProject(t.gx + t.w, t.gy, 0, ox, oy, tw, th), 44, 26);
    include(isoProject(t.gx, t.gy + t.d, 0, ox, oy, tw, th), 44, 26);
    include(isoProject(t.gx + t.w, t.gy + t.d, 0, ox, oy, tw, th), 44, 34);
  }

  for (const e of spec.edges ?? []) {
    include(isoProject(e.from.gx, e.from.gy, e.from.gz ?? 0, ox, oy, tw, th), 36, 26);
    include(isoProject(e.to.gx, e.to.gy, e.to.gz ?? 0, ox, oy, tw, th), 36, 26);
  }

  for (const c of spec.callouts ?? []) {
    const anchor = isoProject(c.gx, c.gy, c.gz ?? 24, ox, oy, tw, th);
    const pillHalfW = Math.max(48, c.text.length * 3.8 + 18);
    include({ x: anchor.x, y: anchor.y - (c.offsetY ?? 32) }, pillHalfW + 14, 26);
  }

  if (!Number.isFinite(minX)) {
    return { vbX: 0, vbY: 0, vbW: spec.viewWidth ?? 640, vbH: spec.viewHeight ?? 360, ox, oy, tw, th };
  }

  const rawW = Math.max(380, maxX - minX);
  const rawH = Math.max(230, maxY - minY);
  return {
    vbX: Number(minX.toFixed(1)),
    vbY: Number(minY.toFixed(1)),
    vbW: Number(rawW.toFixed(1)),
    vbH: Number(rawH.toFixed(1)),
    ox,
    oy,
    tw,
    th,
  };
}

export function IsoScene({
  scene,
  compact = false,
  className = '',
}: {
  scene: IsoSceneSpec;
  compact?: boolean;
  className?: string;
}) {
  const reactId = useId().replace(/:/g, '');
  const uid = `iso-${reactId}`;
  const { vbX, vbY, vbW, vbH, ox, oy, tw, th } = computeSceneBounds(scene);

  // Depth-sort blocks back-to-front using Painter's algorithm (gx + gy ascending)
  const sortedBlocks = [...(scene.blocks ?? [])].sort((a, b) => {
    const da = a.gx + a.gy + ((a.w ?? 0.86) + (a.d ?? 0.86)) * 0.5;
    const db = b.gx + b.gy + ((b.w ?? 0.86) + (b.d ?? 0.86)) * 0.5;
    return da - db;
  });

  const gridTileW = tw * 2;
  const gridTileH = th * 2;

  return (
    <div
      role="region"
      aria-label={scene.ariaLabel ?? 'Interactive isometric algorithm diagram'}
      className={`iso-stage-root relative w-full overflow-hidden rounded-2xl border border-stone-200/90 dark:border-white/10 bg-[#F7F4EE] dark:bg-[#0B0F16] ${className}`}
      style={
        {
          '--iso-neutral-top': 'var(--spura-iso-top, #FFFDF9)',
          '--iso-neutral-left': 'var(--spura-iso-left, #292524)',
          '--iso-neutral-stroke': 'var(--spura-iso-stroke, #1C1917)',
          '--iso-neutral-text': '#1C1917',
          '--iso-active-top': '#FEF3C7',
          '--iso-active-left': '#D97706',
          '--iso-active-stroke': '#B45309',
          '--iso-match-top': '#D1FAE5',
          '--iso-match-left': '#059669',
          '--iso-match-stroke': '#047857',
          '--iso-muted-top': '#E7E5E4',
          '--iso-muted-left': '#78716C',
          '--iso-muted-right': '#D6D3D1',
          '--iso-muted-stroke': '#A8A29E',
          '--iso-muted-text': '#57534E',
        } as React.CSSProperties
      }
    >
      <style>{`
        .iso-actor {
          transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease;
        }
        @media (prefers-reduced-motion: reduce) {
          .iso-actor {
            transition: opacity 140ms ease;
          }
        }
      `}</style>

      {/* Layer 1: Infinite Isometric Diamond Floor Grid */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-65 dark:opacity-30"
      >
        <defs>
          <pattern
            id={`${uid}-floor`}
            width={gridTileW}
            height={gridTileH}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M 0 ${th} L ${tw} 0 L ${gridTileW} ${th} L ${tw} ${gridTileH} Z`}
              fill="none"
              stroke="currentColor"
              strokeWidth="0.75"
              className="text-stone-300 dark:text-slate-700"
            />
          </pattern>
          <radialGradient id={`${uid}-vignette`} cx="50%" cy="50%" r="60%">
            <stop offset="55%" stopColor="white" stopOpacity="1" />
            <stop offset="100%" stopColor="white" stopOpacity="0.12" />
          </radialGradient>
          <mask id={`${uid}-floor-mask`}>
            <rect width="100%" height="100%" fill={`url(#${uid}-vignette)`} />
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill={`url(#${uid}-floor)`}
          mask={`url(#${uid}-floor-mask)`}
        />
      </svg>

      {/* Layer 2: Interactive Isometric Scene SVG */}
      <svg
        role="img"
        aria-label={scene.ariaLabel ?? scene.caption ?? 'Algorithm step diagram'}
        viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
        className={`relative z-10 block w-full ${
          compact ? 'min-h-[215px] max-h-[340px]' : 'min-h-[300px] sm:min-h-[360px] max-h-[470px]'
        }`}
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          {/* Terracotta / SPURA Amber Diagonal Hatch (Active right face) */}
          <pattern
            id={`${uid}-hatch-accent`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="#FDE68A" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#D97706" strokeWidth="2.6" />
          </pattern>

          {/* Neutral Warm Hatch (Default right face — tactile editorial cube look) */}
          <pattern
            id={`${uid}-hatch-neutral`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="#FED7AA" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#EA580C" strokeWidth="2.1" strokeOpacity="0.65" />
          </pattern>

          {/* Soft Visited Hatch */}
          <pattern
            id={`${uid}-hatch-soft`}
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="7" height="7" fill="#F5F5F4" />
            <line x1="0" y1="0" x2="0" y2="7" stroke="#A8A29E" strokeWidth="2" />
          </pattern>

          {/* Emerald Matched Hatch */}
          <pattern
            id={`${uid}-hatch-emerald`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="#A7F3D0" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#059669" strokeWidth="2.5" />
          </pattern>

          {/* Rose Danger Hatch */}
          <pattern
            id={`${uid}-hatch-rose`}
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="6" height="6" fill="#FECDD3" />
            <line x1="0" y1="0" x2="0" y2="6" stroke="#E11D48" strokeWidth="2.4" />
          </pattern>

          {/* Track Rail Band Hatch */}
          <pattern
            id={`${uid}-track-hatch`}
            width="8"
            height="8"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <rect width="8" height="8" fill="rgba(245, 158, 11, 0.14)" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="rgba(217, 119, 6, 0.42)" strokeWidth="2.2" />
          </pattern>

          <marker
            id={`${uid}-arrow-active`}
            markerWidth="7"
            markerHeight="7"
            refX="5.5"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0.5, 6.5 3.5, 0 6.5" fill="#D97706" />
          </marker>
          <marker
            id={`${uid}-arrow-chosen`}
            markerWidth="7"
            markerHeight="7"
            refX="5.5"
            refY="3.5"
            orient="auto"
          >
            <polygon points="0 0.5, 6.5 3.5, 0 6.5" fill="#059669" />
          </marker>
          <marker
            id={`${uid}-arrow-neutral`}
            markerWidth="6.5"
            markerHeight="6.5"
            refX="5"
            refY="3.25"
            orient="auto"
          >
            <polygon points="0 0.5, 6 3.25, 0 6" fill="#78716C" />
          </marker>
        </defs>

        {/* 1. Isometric Window / Subarray Tracks on the Floor */}
        {(scene.tracks ?? []).map((track) => {
          const n = isoProject(track.gx, track.gy, 0, ox, oy, tw, th);
          const e = isoProject(track.gx + track.w, track.gy, 0, ox, oy, tw, th);
          const s = isoProject(track.gx + track.w, track.gy + track.d, 0, ox, oy, tw, th);
          const w = isoProject(track.gx, track.gy + track.d, 0, ox, oy, tw, th);
          const stroke =
            track.tone === 'emerald'
              ? '#059669'
              : track.tone === 'neutral'
                ? '#78716C'
                : '#D97706';
          const fill =
            track.tone === 'emerald'
              ? 'rgba(16, 185, 129, 0.14)'
              : track.tone === 'neutral'
                ? 'rgba(120, 113, 108, 0.10)'
                : `url(#${uid}-track-hatch)`;

          return (
            <g key={track.id} className="iso-actor">
              <polygon
                points={pts([n, e, s, w])}
                fill={fill}
                stroke={stroke}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              {track.label && (
                <text
                  x={(w.x + s.x) / 2 - 4}
                  y={Math.max(w.y, s.y) + 22}
                  textAnchor="middle"
                  fontSize="10.5"
                  fontWeight="700"
                  fill={stroke}
                  className="select-none font-sans"
                >
                  {track.label}
                </text>
              )}
            </g>
          );
        })}

        {/* 2. Isometric Floor Pads & Glowing Dashed Null Slots */}
        {(scene.pads ?? []).map((pad) => {
          const pw = pad.w ?? 0.86;
          const pd = pad.d ?? 0.86;
          const n = isoProject(pad.gx, pad.gy, 0, ox, oy, tw, th);
          const e = isoProject(pad.gx + pw, pad.gy, 0, ox, oy, tw, th);
          const s = isoProject(pad.gx + pw, pad.gy + pd, 0, ox, oy, tw, th);
          const w = isoProject(pad.gx, pad.gy + pd, 0, ox, oy, tw, th);
          const center = isoProject(pad.gx + pw / 2, pad.gy + pd / 2, 0, ox, oy, tw, th);

          const color =
            pad.tone === 'emerald'
              ? '#10B981'
              : pad.tone === 'rose'
                ? '#F43F5E'
                : pad.tone === 'neutral'
                  ? '#78716C'
                  : '#EA580C';
          const fill =
            pad.tone === 'emerald'
              ? 'rgba(16, 185, 129, 0.12)'
              : pad.tone === 'rose'
                ? 'rgba(244, 63, 94, 0.12)'
                : pad.tone === 'neutral'
                  ? 'rgba(120, 113, 108, 0.08)'
                  : 'rgba(234, 88, 12, 0.13)';

          return (
            <g key={pad.id} className="iso-actor">
              <polygon
                points={pts([n, e, s, w])}
                fill={fill}
                stroke={color}
                strokeWidth="1.5"
                strokeDasharray={pad.dashed !== false ? '4 2.5' : undefined}
                strokeLinejoin="round"
              />
              <circle cx={center.x} cy={center.y} r="3.5" fill={color} />
              {pad.label && (
                <text
                  x={center.x}
                  y={s.y + 13}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  fill={color}
                >
                  {pad.label}
                </text>
              )}
            </g>
          );
        })}

        {/* 3. Isometric Connector Branches & Graph/Tree Edges */}
        {(scene.edges ?? []).map((edge) => {
          const p1 = isoProject(edge.from.gx, edge.from.gy, edge.from.gz ?? 2, ox, oy, tw, th);
          const p2 = isoProject(edge.to.gx, edge.to.gy, edge.to.gz ?? 2, ox, oy, tw, th);
          const state = edge.state ?? 'neutral';

          const stroke =
            state === 'active'
              ? '#D97706'
              : state === 'chosen'
                ? '#059669'
                : state === 'skipped'
                  ? '#A8A29E'
                  : '#57534E';
          const strokeWidth = state === 'active' || state === 'chosen' ? 2.4 : 1.5;
          const dash =
            state === 'dashed' || state === 'skipped' ? '4 3' : undefined;
          const opacity = state === 'skipped' ? 0.38 : 0.92;
          const marker = edge.directed
            ? state === 'active'
              ? `url(#${uid}-arrow-active)`
              : state === 'chosen'
                ? `url(#${uid}-arrow-chosen)`
                : `url(#${uid}-arrow-neutral)`
            : undefined;

          const midX = (p1.x + p2.x) / 2;
          const midY = (p1.y + p2.y) / 2;

          return (
            <g key={edge.id} className="iso-actor" style={{ opacity }}>
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={stroke}
                strokeWidth={strokeWidth}
                strokeDasharray={dash}
                strokeLinecap="round"
                markerEnd={marker}
              />
              {edge.label && (
                <g transform={`translate(${midX}, ${midY - 6})`}>
                  <rect
                    x={-Math.max(12, edge.label.length * 3.6 + 6)}
                    y="-8.5"
                    width={Math.max(24, edge.label.length * 7.2 + 12)}
                    height="16"
                    rx="8"
                    fill={
                      state === 'active'
                        ? '#FEF3C7'
                        : state === 'chosen'
                          ? '#D1FAE5'
                          : '#F5F5F4'
                    }
                    stroke={stroke}
                    strokeWidth="1.1"
                  />
                  <text
                    textAnchor="middle"
                    dy="3.2"
                    fontSize="9.5"
                    fontWeight="700"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    fill={state === 'active' ? '#92400E' : state === 'chosen' ? '#065F46' : '#44403C'}
                  >
                    {edge.label}
                  </text>
                </g>
              )}
            </g>
          );
        })}

        {/* 4. Tactile 3-Face Isometric Blocks (Depth-Sorted Back-to-Front) */}
        {sortedBlocks.map((b) => {
          const bw = b.w ?? 0.86;
          const bd = b.d ?? 0.86;
          const bh = b.height ?? 22;
          const lift = b.lift ?? 0;
          const palette = getTonePalette(b.tone ?? 'neutral', uid);

          // Base coordinates at ground level (for shadow when lifted)
          const gN = isoProject(b.gx, b.gy, 0, ox, oy, tw, th);
          const gE = isoProject(b.gx + bw, b.gy, 0, ox, oy, tw, th);
          const gS = isoProject(b.gx + bw, b.gy + bd, 0, ox, oy, tw, th);
          const gW = isoProject(b.gx, b.gy + bd, 0, ox, oy, tw, th);

          // Unlifted block coordinates (we apply `lift` via CSS transform translate(0, -lift) so lifting animates smoothly!)
          const tN = isoProject(b.gx, b.gy, bh, ox, oy, tw, th);
          const tE = isoProject(b.gx + bw, b.gy, bh, ox, oy, tw, th);
          const tS = isoProject(b.gx + bw, b.gy + bd, bh, ox, oy, tw, th);
          const tW = isoProject(b.gx, b.gy + bd, bh, ox, oy, tw, th);

          const bW = gW;
          const bS = gS;
          const bE = gE;

          const topCenter = {
            x: (tN.x + tS.x) / 2,
            y: (tE.y + tW.y) / 2,
          };

          const displayLabel =
            b.label.length > 10 ? `${b.label.slice(0, 9)}…` : b.label;
          const fontSize =
            displayLabel.length <= 3 ? 12.5 : displayLabel.length <= 6 ? 10.5 : 9;

          return (
            <g key={b.id} style={{ opacity: palette.opacity }} className="iso-actor">
              {/* Ground drop-shadow diamond when physically lifted */}
              {lift > 0 && (
                <polygon
                  points={pts([gN, gE, gS, gW])}
                  fill="rgba(28, 25, 23, 0.16)"
                  className="dark:fill-black/45"
                />
              )}

              {/* Lifted 3-face cube group */}
              <g
                className="iso-actor"
                style={{ transform: `translate(0px, ${-lift}px)` }}
              >
                {/* Left Shaded Ink Face */}
                <polygon
                  points={pts([tW, tS, bS, bW])}
                  fill={palette.left}
                  stroke={palette.stroke}
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />

                {/* Right Diagonal-Hatched Face */}
                <polygon
                  points={pts([tS, tE, bE, bS])}
                  fill={palette.rightFill}
                  stroke={palette.stroke}
                  strokeWidth="1.25"
                  strokeLinejoin="round"
                />

                {/* Top Crisp Face */}
                <polygon
                  points={pts([tN, tE, tS, tW])}
                  fill={palette.top}
                  stroke={palette.stroke}
                  strokeWidth="1.35"
                  strokeLinejoin="round"
                />

                {/* Value Label on Top Face */}
                <text
                  x={topCenter.x}
                  y={topCenter.y + 3.8}
                  textAnchor="middle"
                  fontSize={fontSize}
                  fontWeight="800"
                  fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
                  fill={palette.text}
                  className="select-none"
                >
                  {displayLabel}
                </text>

                {/* Pointer Badges Hovering Over Block (e.g. left, right, mid, curr) */}
                {b.pointerLabels && b.pointerLabels.length > 0 && (
                  <g transform={`translate(${topCenter.x}, ${tN.y - 16})`}>
                    <line
                      x1="0"
                      y1="4"
                      x2="0"
                      y2="14"
                      stroke="#D97706"
                      strokeWidth="1.4"
                    />
                    <circle cx="0" cy="14" r="2.2" fill="#D97706" />
                    {(() => {
                      const joined = b.pointerLabels.join(', ');
                      const pillW = Math.max(28, joined.length * 6.4 + 12);
                      return (
                        <>
                          <rect
                            x={-pillW / 2}
                            y="-11"
                            width={pillW}
                            height="16"
                            rx="5"
                            fill="#1C1917"
                            stroke="#F59E0B"
                            strokeWidth="1.2"
                          />
                          <text
                            textAnchor="middle"
                            dy="0.5"
                            fontSize="9.5"
                            fontWeight="800"
                            fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                            fill="#FCD34D"
                            className="select-none"
                          >
                            {joined}
                          </text>
                        </>
                      );
                    })()}
                  </g>
                )}
              </g>
            </g>
          );
        })}

        {/* 4b. Foreground Sub-Labels (indices / Big-O tags rendered above cubes so towers never clip them) */}
        {sortedBlocks.map((b) => {
          if (!b.subLabel) return null;
          const bw = b.w ?? 0.86;
          const bd = b.d ?? 0.86;
          const lift = b.lift ?? 0;
          const bS = isoProject(b.gx + bw, b.gy + bd, 0, ox, oy, tw, th);
          return (
            <text
              key={`${b.id}-sub`}
              x={bS.x - 8}
              y={bS.y + 13 - lift}
              textAnchor="middle"
              fontSize="9.5"
              fontWeight="700"
              fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
              fill="#78716C"
              className="select-none dark:fill-slate-400"
            >
              {b.subLabel}
            </text>
          );
        })}

        {/* 5. Topmost Foreground Callout Layer (Pad + Block + Standalone Callouts — never occluded by cubes) */}
        {(scene.pads ?? []).map((pad) => {
          if (!pad.callout) return null;
          const pw = pad.w ?? 0.86;
          const pd = pad.d ?? 0.86;
          const center = isoProject(pad.gx + pw / 2, pad.gy + pd / 2, 0, ox, oy, tw, th);
          return renderFloatingCallout(
            `${pad.id}-say`,
            center.x,
            center.y,
            pad.callout,
            pad.tone === 'emerald' ? 'emerald' : pad.tone === 'rose' ? 'rose' : 'accent',
            34,
          );
        })}

        {sortedBlocks.map((b) => {
          if (!b.callout) return null;
          const bw = b.w ?? 0.86;
          const bd = b.d ?? 0.86;
          const bh = b.height ?? 22;
          const lift = b.lift ?? 0;
          const tN = isoProject(b.gx, b.gy, bh, ox, oy, tw, th);
          const tS = isoProject(b.gx + bw, b.gy + bd, bh, ox, oy, tw, th);
          const topCenterX = (tN.x + tS.x) / 2;
          const anchorY = (b.pointerLabels?.length ? tN.y - 31 : tN.y - 4) - lift;
          return renderFloatingCallout(
            `${b.id}-callout`,
            topCenterX,
            anchorY,
            b.callout,
            b.calloutTone ?? 'accent',
            26,
          );
        })}

        {(scene.callouts ?? []).map((c) => {
          const anchor = isoProject(c.gx, c.gy, c.gz ?? 24, ox, oy, tw, th);
          return renderFloatingCallout(
            c.id,
            anchor.x,
            anchor.y,
            c.text,
            c.tone ?? 'accent',
            c.offsetY ?? 36,
          );
        })}
      </svg>

      {scene.caption && (
        <div className="relative z-10 border-t border-stone-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0D121B]/90 px-4 py-2 text-xs font-medium text-stone-600 dark:text-slate-300 flex items-center justify-between gap-2">
          <span>{scene.caption}</span>
          <span className="text-[10px] uppercase tracking-wider font-semibold text-amber-700 dark:text-amber-400 shrink-0">
            2.5D Isometric View
          </span>
        </div>
      )}
    </div>
  );
}

function renderFloatingCallout(
  key: string,
  anchorX: number,
  anchorY: number,
  text: string,
  tone: 'accent' | 'emerald' | 'dark' | 'rose',
  liftPx = 26,
) {
  const colors = getCalloutColors(tone);
  const pillW = Math.max(54, text.length * 6.5 + 18);
  const pillY = anchorY - liftPx;

  return (
    <g key={key} className="iso-actor">
      <line
        x1={anchorX}
        y1={anchorY}
        x2={anchorX}
        y2={pillY + 9}
        stroke={colors.bg}
        strokeWidth="1.4"
      />
      <circle cx={anchorX} cy={anchorY} r="2.6" fill={colors.dot} />
      <rect
        x={anchorX - pillW / 2}
        y={pillY - 11}
        width={pillW}
        height="20"
        rx="10"
        fill={colors.bg}
        stroke={colors.border}
        strokeWidth="1"
      />
      <text
        x={anchorX}
        y={pillY + 2.5}
        textAnchor="middle"
        fontSize="10.2"
        fontWeight="700"
        fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
        fill={colors.text}
        className="select-none"
      >
        {text}
      </text>
    </g>
  );
}
