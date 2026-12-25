'use client';

import React, { useEffect, useRef } from 'react';
import type { DiagramArray } from '@/lib/trace/diagram-parser';
import {
  IsoScene,
  type IsoBlockActor,
  type IsoTone,
  type IsoTrackActor,
} from '@/components/iso-engine/IsoPrimitives';

interface ArrayPointersDiagramProps {
  arrays: DiagramArray[];
}

function inferWindowRange(
  arr: DiagramArray,
): { start: number; end: number; label: string } | undefined {
  if (arr.activeRange) {
    return {
      start: arr.activeRange.start,
      end: arr.activeRange.end,
      label: `range [${arr.activeRange.start}..${arr.activeRange.end}]`,
    };
  }
  const byName = new Map(arr.pointers.map((p) => [p.name.toLowerCase(), p.index]));
  const pairs: Array<[string, string]> = [
    ['left', 'right'],
    ['l', 'r'],
    ['low', 'high'],
    ['lo', 'hi'],
    ['start', 'end'],
  ];
  for (const [a, b] of pairs) {
    const ia = byName.get(a);
    const ib = byName.get(b);
    if (ia !== undefined && ib !== undefined && ia <= ib) {
      return { start: ia, end: ib, label: `${a}..${b} [${ia}..${ib}]` };
    }
  }
  return undefined;
}

export function ArrayPointersDiagram({ arrays }: ArrayPointersDiagramProps) {
  const prevValuesRef = useRef<Record<string, string[]>>({});
  const snapshotForNextRender: Record<string, string[]> = {};

  useEffect(() => {
    prevValuesRef.current = snapshotForNextRender;
  });

  if (!arrays || arrays.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 dark:border-white/10 p-4 text-xs italic text-stone-500 dark:text-slate-400">
        No active arrays in scope on this step.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {arrays.map((arr) => {
        const key = `${arr.name}:${arr.id}`;
        const prevVals = prevValuesRef.current[key];
        snapshotForNextRender[key] = arr.items.map((it) => it.value);

        const pointersByIndex = new Map<number, string[]>();
        for (const p of arr.pointers) {
          const list = pointersByIndex.get(p.index) ?? [];
          if (!list.includes(p.name)) list.push(p.name);
          pointersByIndex.set(p.index, list);
        }

        const windowRange = inferWindowRange(arr);

        // Keep SVG readable even for larger arrays by framing up to 12 items around active pointers
        const MAX_VISIBLE = 12;
        let sliceStart = 0;
        if (arr.items.length > MAX_VISIBLE) {
          const focusIdx =
            arr.pointers[0]?.index ?? windowRange?.start ?? 0;
          sliceStart = Math.max(
            0,
            Math.min(arr.items.length - MAX_VISIBLE, focusIdx - Math.floor(MAX_VISIBLE / 2)),
          );
        }
        const visibleItems = arr.items.slice(sliceStart, sliceStart + MAX_VISIBLE);

        const stepX = 1.16;
        const blocks: IsoBlockActor[] = visibleItems.map((item, localIdx) => {
          const pNames = pointersByIndex.get(item.index) ?? [];
          const hasPtr = pNames.length > 0;
          const isMid = pNames.some((n) => ['mid', 'm', 'pivot'].includes(n.toLowerCase()));
          const inWindow =
            !windowRange || (item.index >= windowRange.start && item.index <= windowRange.end);

          const oldVal =
            prevVals && prevVals.length === arr.items.length ? prevVals[item.index] : undefined;
          const mutated = oldVal !== undefined && oldVal !== item.value;

          let tone: IsoTone = 'neutral';
          if (mutated || isMid) tone = 'matched';
          else if (hasPtr || item.isHighlighted) tone = 'active';
          else if (!inWindow) tone = 'dimmed';
          else if (windowRange) tone = 'visited';

          return {
            id: `${arr.id}-${item.index}`,
            gx: localIdx * stepX,
            gy: 0,
            w: 0.9,
            d: 0.9,
            height: 23,
            lift: hasPtr || mutated ? 13 : inWindow && windowRange ? 5 : 0,
            tone,
            label: item.value,
            subLabel: `[${item.index}]`,
            pointerLabels: hasPtr ? pNames : undefined,
            callout: mutated ? `${oldVal} → ${item.value}` : undefined,
            calloutTone: 'emerald',
          };
        });

        const tracks: IsoTrackActor[] = [];
        if (windowRange) {
          const visStart = Math.max(0, windowRange.start - sliceStart);
          const visEnd = Math.min(visibleItems.length - 1, windowRange.end - sliceStart);
          if (visStart <= visEnd && visEnd >= 0 && visStart < visibleItems.length) {
            tracks.push({
              id: `${arr.id}-track`,
              gx: visStart * stepX - 0.16,
              gy: -0.18,
              w: (visEnd - visStart) * stepX + 1.22,
              d: 1.26,
              tone: 'accent',
              label: windowRange.label,
            });
          }
        }

        return (
          <div key={arr.id} className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2 px-0.5">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-stone-500 dark:text-slate-400">Array</span>
                <strong className="font-mono font-bold text-stone-900 dark:text-white">
                  {arr.name}
                </strong>
                <span className="text-[11px] text-stone-400 dark:text-slate-500">
                  (len {arr.items.length}
                  {arr.items.length > MAX_VISIBLE
                    ? ` · showing [${sliceStart}..${sliceStart + visibleItems.length - 1}]`
                    : ''}
                  )
                </span>
              </div>
              {arr.pointers.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {arr.pointers.map((p) => (
                    <span
                      key={`${p.name}-${p.index}`}
                      className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 border border-amber-500/30 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-300"
                    >
                      {p.name} = {p.index}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <IsoScene
              compact
              scene={{
                blocks,
                tracks,
                ariaLabel: `Isometric array ${arr.name}`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
