import type {
  IsoBlockActor,
  IsoCalloutActor,
  IsoEdgeActor,
  IsoPadActor,
  IsoSceneSpec,
  IsoTone,
  IsoTrackActor,
} from '@/components/iso-engine/IsoPrimitives';

export type StepPhase =
  | 'CONCEPT'
  | 'SETUP'
  | 'COMPARE'
  | 'SLIDE'
  | 'OPERATION'
  | 'PRUNE'
  | 'RESULT';

export interface LessonMetric {
  label: string;
  value: string | number;
  highlight?: boolean;
}

export interface VisualLessonStep {
  title: string;
  phase: StepPhase;
  narrative: string;
  insight?: {
    kind: 'Key Intuition' | 'Notice' | 'Cost' | 'Invariant';
    text: string;
  };
  javaFocusLines: number[];
  pseudoFocusLines: number[];
  metrics: LessonMetric[];
  scene: IsoSceneSpec;
}

export interface VisualLesson {
  slug: string;
  legacyAliases?: string[];
  chapterNo: string;
  chapterTitle: string;
  title: string;
  tagline: string;
  level: 'Beginner' | 'Intermediate' | 'Advanced';
  timeComplexity: string;
  spaceComplexity: string;
  javaLines: string[];
  pseudoLines: string[];
  steps: VisualLessonStep[];
}

/**
 * Helper 1: 1D Isometric Array / Sliding Window Scene
 */
export function buildArrayIsoScene(opts: {
  values: Array<string | number>;
  subLabels?: string[];
  lifted?: number[];
  active?: number[];
  matched?: number[];
  visited?: number[];
  dimmed?: number[];
  danger?: number[];
  heights?: number[];
  waterHeights?: number[];
  pointers?: Record<number, string[]>;
  blockCallouts?: Record<number, { text: string; tone?: 'accent' | 'emerald' | 'dark' | 'rose' }>;
  windowRange?: { start: number; end: number; label?: string; tone?: 'accent' | 'emerald' };
  floatingCallout?: {
    index: number;
    text: string;
    tone?: 'accent' | 'emerald' | 'dark' | 'rose';
    gz?: number;
  };
  caption?: string;
}): IsoSceneSpec {
  const stepX = 1.15;
  const liftedSet = new Set(opts.lifted ?? []);
  const activeSet = new Set(opts.active ?? []);
  const matchedSet = new Set(opts.matched ?? []);
  const visitedSet = new Set(opts.visited ?? []);
  const dimmedSet = new Set(opts.dimmed ?? []);
  const dangerSet = new Set(opts.danger ?? []);

  const blocks: IsoBlockActor[] = [];
  opts.values.forEach((v, idx) => {
    let tone: IsoTone = 'neutral';
    if (matchedSet.has(idx)) tone = 'matched';
    else if (dangerSet.has(idx)) tone = 'danger';
    else if (activeSet.has(idx) || liftedSet.has(idx)) tone = 'active';
    else if (visitedSet.has(idx)) tone = 'visited';
    else if (dimmedSet.has(idx)) tone = 'dimmed';

    const h = opts.heights?.[idx] ?? 22;
    const isLifted = liftedSet.has(idx);
    const bc = opts.blockCallouts?.[idx];

    blocks.push({
      id: `arr-${idx}`,
      gx: idx * stepX,
      gy: 0,
      w: 0.9,
      d: 0.9,
      height: h,
      lift: isLifted ? 14 : 0,
      tone,
      label: String(v),
      subLabel: opts.subLabels ? opts.subLabels[idx] : `[${idx}]`,
      pointerLabels: opts.pointers?.[idx],
      callout: bc?.text,
      calloutTone: bc?.tone,
    });

    const wh = opts.waterHeights?.[idx] ?? 0;
    if (wh > 0) {
      blocks.push({
        id: `water-${idx}`,
        gx: idx * stepX,
        gy: 0,
        w: 0.9,
        d: 0.9,
        height: wh,
        lift: h,
        tone: 'water',
        label: `+${Math.max(1, Math.round(wh / 12))}`,
      });
    }
  });

  const tracks: IsoTrackActor[] = [];
  if (opts.windowRange) {
    const { start, end, label, tone } = opts.windowRange;
    tracks.push({
      id: 'window-track',
      gx: start * stepX - 0.16,
      gy: -0.18,
      w: (end - start) * stepX + 1.22,
      d: 1.26,
      tone: tone ?? 'accent',
      label,
    });
  }

  const callouts: IsoCalloutActor[] = [];
  if (opts.floatingCallout) {
    callouts.push({
      id: 'scene-callout',
      gx: opts.floatingCallout.index * stepX + 0.45,
      gy: 0.45,
      gz: opts.floatingCallout.gz ?? 44,
      text: opts.floatingCallout.text,
      tone: opts.floatingCallout.tone ?? 'accent',
    });
  }

  return {
    blocks,
    tracks,
    callouts,
    caption: opts.caption,
  };
}

/**
 * Helper 2: Dual Parallel Isometric Strips (e.g. Prefix Sums, DP dependency, HashMap lookup)
 */
export function buildDualRowIsoScene(opts: {
  topRow: {
    values: Array<string | number>;
    rowLabel?: string;
    active?: number[];
    matched?: number[];
    dimmed?: number[];
    pointers?: Record<number, string[]>;
  };
  bottomRow: {
    values: Array<string | number>;
    rowLabel?: string;
    active?: number[];
    matched?: number[];
    lifted?: number[];
    pointers?: Record<number, string[]>;
    callouts?: Record<number, { text: string; tone?: 'accent' | 'emerald' | 'dark' | 'rose' }>;
  };
  links?: Array<{
    fromRow: 'top' | 'bottom';
    fromIdx: number;
    toRow: 'top' | 'bottom';
    toIdx: number;
    state?: 'neutral' | 'active' | 'chosen';
    label?: string;
  }>;
  caption?: string;
}): IsoSceneSpec {
  const stepX = 1.18;
  const rowGapY = 2.15;
  const blocks: IsoBlockActor[] = [];

  opts.topRow.values.forEach((v, i) => {
    const tone: IsoTone = opts.topRow.matched?.includes(i)
      ? 'matched'
      : opts.topRow.active?.includes(i)
        ? 'active'
        : opts.topRow.dimmed?.includes(i)
          ? 'dimmed'
          : 'neutral';
    blocks.push({
      id: `top-${i}`,
      gx: i * stepX,
      gy: 0,
      w: 0.88,
      d: 0.88,
      height: 20,
      lift: opts.topRow.active?.includes(i) ? 10 : 0,
      tone,
      label: String(v),
      subLabel: i === 0 && opts.topRow.rowLabel ? `${opts.topRow.rowLabel}[0]` : `[${i}]`,
      pointerLabels: opts.topRow.pointers?.[i],
    });
  });

  opts.bottomRow.values.forEach((v, i) => {
    const isLifted = opts.bottomRow.lifted?.includes(i) || opts.bottomRow.active?.includes(i);
    const tone: IsoTone = opts.bottomRow.matched?.includes(i)
      ? 'matched'
      : opts.bottomRow.active?.includes(i)
        ? 'active'
        : 'visited';
    const c = opts.bottomRow.callouts?.[i];
    blocks.push({
      id: `bot-${i}`,
      gx: i * stepX,
      gy: rowGapY,
      w: 0.88,
      d: 0.88,
      height: 22,
      lift: isLifted ? 13 : 0,
      tone,
      label: String(v),
      subLabel: i === 0 && opts.bottomRow.rowLabel ? `${opts.bottomRow.rowLabel}[0]` : `[${i}]`,
      pointerLabels: opts.bottomRow.pointers?.[i],
      callout: c?.text,
      calloutTone: c?.tone,
    });
  });

  const edges: IsoEdgeActor[] = (opts.links ?? []).map((lnk, idx) => ({
    id: `lnk-${idx}`,
    from: {
      gx: lnk.fromIdx * stepX + 0.44,
      gy: (lnk.fromRow === 'top' ? 0 : rowGapY) + 0.44,
      gz: 12,
    },
    to: {
      gx: lnk.toIdx * stepX + 0.44,
      gy: (lnk.toRow === 'top' ? 0 : rowGapY) + 0.44,
      gz: 12,
    },
    state: lnk.state ?? 'active',
    directed: true,
    label: lnk.label,
  }));

  return { blocks, edges, caption: opts.caption };
}

/**
 * Helper 3: Isometric Linked List Scene (with pointer surgery & NULL floor pad)
 */
export function buildLinkedListIsoScene(opts: {
  nodes: Array<{
    val: string | number;
    tone?: IsoTone;
    lifted?: boolean;
    pointers?: string[];
    callout?: string;
    calloutTone?: 'accent' | 'emerald' | 'dark' | 'rose';
  }>;
  links: Array<{
    from: number;
    to: number | 'null-left' | 'null-right';
    state?: 'neutral' | 'active' | 'chosen' | 'skipped' | 'dashed';
    label?: string;
  }>;
  showLeftNull?: boolean;
  showRightNull?: boolean;
  caption?: string;
}): IsoSceneSpec {
  const stepX = 1.65;
  const startX = opts.showLeftNull ? 1.65 : 0;

  const blocks: IsoBlockActor[] = opts.nodes.map((n, idx) => ({
    id: `ll-${idx}`,
    gx: startX + idx * stepX,
    gy: 0,
    w: 0.94,
    d: 0.94,
    height: 23,
    lift: n.lifted ? 13 : 0,
    tone: n.tone ?? 'neutral',
    label: String(n.val),
    subLabel: `node ${idx}`,
    pointerLabels: n.pointers,
    callout: n.callout,
    calloutTone: n.calloutTone,
  }));

  const pads: IsoPadActor[] = [];
  if (opts.showLeftNull) {
    pads.push({
      id: 'null-left',
      gx: 0,
      gy: 0.05,
      w: 0.84,
      d: 0.84,
      tone: 'neutral',
      dashed: true,
      label: 'null',
    });
  }
  const rightNullX = startX + opts.nodes.length * stepX;
  if (opts.showRightNull !== false) {
    pads.push({
      id: 'null-right',
      gx: rightNullX,
      gy: 0.05,
      w: 0.84,
      d: 0.84,
      tone: 'accent',
      dashed: true,
      label: 'null',
    });
  }

  const edges: IsoEdgeActor[] = opts.links.map((l, idx) => {
    const fromGx = startX + l.from * stepX + 0.47;
    const toGx =
      l.to === 'null-left'
        ? 0.42
        : l.to === 'null-right'
          ? rightNullX + 0.42
          : startX + l.to * stepX + 0.47;
    return {
      id: `ll-edge-${idx}`,
      from: { gx: fromGx, gy: 0.47, gz: 11 },
      to: { gx: toGx, gy: 0.47, gz: l.to === 'null-left' || l.to === 'null-right' ? 2 : 11 },
      state: l.state ?? 'neutral',
      directed: true,
      label: l.label,
    };
  });

  return { blocks, pads, edges, caption: opts.caption };
}

/**
 * Helper 4: Isometric Tree / Graph Scene
 */
export function buildTreeOrGraphIsoScene(opts: {
  nodes: Array<{
    id: string;
    gx: number;
    gy: number;
    label: string;
    subLabel?: string;
    tone?: IsoTone;
    lifted?: boolean;
    height?: number;
    pointers?: string[];
    callout?: string;
    calloutTone?: 'accent' | 'emerald' | 'dark' | 'rose';
  }>;
  edges: Array<{
    from: string;
    to: string;
    state?: 'neutral' | 'active' | 'chosen' | 'skipped' | 'dashed';
    directed?: boolean;
    label?: string;
  }>;
  pads?: IsoPadActor[];
  tracks?: IsoTrackActor[];
  caption?: string;
}): IsoSceneSpec {
  const byId = new Map(opts.nodes.map((n) => [n.id, n]));
  const padById = new Map((opts.pads ?? []).map((p) => [p.id, p]));

  const blocks: IsoBlockActor[] = opts.nodes.map((n) => ({
    id: n.id,
    gx: n.gx,
    gy: n.gy,
    w: 0.9,
    d: 0.9,
    height: n.height ?? 23,
    lift: n.lifted ? 13 : 0,
    tone: n.tone ?? 'neutral',
    label: n.label,
    subLabel: n.subLabel,
    pointerLabels: n.pointers,
    callout: n.callout,
    calloutTone: n.calloutTone,
  }));

  const edges: IsoEdgeActor[] = [];
  opts.edges.forEach((e, idx) => {
    const srcNode = byId.get(e.from);
    const dstNode = byId.get(e.to);
    const dstPad = padById.get(e.to);
    if (!srcNode || (!dstNode && !dstPad)) return;

    const toGx = dstNode ? dstNode.gx + 0.45 : (dstPad!.gx + (dstPad!.w ?? 0.86) / 2);
    const toGy = dstNode ? dstNode.gy + 0.45 : (dstPad!.gy + (dstPad!.d ?? 0.86) / 2);

    edges.push({
      id: `tg-edge-${idx}`,
      from: { gx: srcNode.gx + 0.45, gy: srcNode.gy + 0.45, gz: 4 },
      to: { gx: toGx, gy: toGy, gz: dstNode ? 4 : 1 },
      state: e.state ?? 'neutral',
      directed: e.directed,
      label: e.label,
    });
  });

  return {
    blocks,
    edges,
    pads: opts.pads,
    tracks: opts.tracks,
    caption: opts.caption,
  };
}
