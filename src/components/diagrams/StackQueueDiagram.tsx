'use client';

import React from 'react';
import type { DiagramStack } from '@/lib/trace/diagram-parser';
import {
  IsoScene,
  type IsoBlockActor,
  type IsoPadActor,
  type IsoTrackActor,
} from '@/components/iso-engine/IsoPrimitives';

interface StackQueueDiagramProps {
  stacks: DiagramStack[];
}

export function StackQueueDiagram({ stacks }: StackQueueDiagramProps) {
  if (!stacks || stacks.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 dark:border-white/10 p-4 text-xs italic text-stone-500 dark:text-slate-400">
        No active stack or queue structures in memory.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {stacks.map((st, idx) => {
        const isQueue = st.name.toLowerCase().includes('q');
        const visible = st.items.slice(-10);
        const stepX = 1.15;

        const blocks: IsoBlockActor[] = visible.map((val, i) => {
          const isTop = !isQueue && i === visible.length - 1;
          const isFront = isQueue && i === 0;
          const isBack = isQueue && i === visible.length - 1 && visible.length > 1;
          const highlighted = isTop || isFront;

          const ptrs: string[] = [];
          if (isTop) ptrs.push('TOP');
          if (isFront) ptrs.push('FRONT');
          if (isBack) ptrs.push('BACK');

          return {
            id: `st-${idx}-${i}`,
            gx: i * stepX,
            gy: 0,
            w: 0.9,
            d: 0.9,
            height: 23,
            lift: highlighted ? 13 : 0,
            tone: highlighted ? 'active' : 'visited',
            label: val,
            subLabel: `[${i}]`,
            pointerLabels: ptrs.length > 0 ? ptrs : undefined,
          };
        });

        const pads: IsoPadActor[] =
          visible.length === 0
            ? [
                {
                  id: `empty-${idx}`,
                  gx: 0,
                  gy: 0,
                  w: 1.1,
                  d: 1.1,
                  tone: 'neutral',
                  dashed: true,
                  callout: 'empty',
                },
              ]
            : [];

        const tracks: IsoTrackActor[] =
          visible.length > 0
            ? [
                {
                  id: `st-track-${idx}`,
                  gx: -0.16,
                  gy: -0.18,
                  w: (visible.length - 1) * stepX + 1.22,
                  d: 1.26,
                  tone: 'accent',
                  label: isQueue ? 'FIFO Queue' : 'LIFO Stack',
                },
              ]
            : [];

        return (
          <div key={`${st.name}-${idx}`} className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5 text-xs">
              <span className="font-semibold text-stone-500 dark:text-slate-400">
                {isQueue ? 'Queue' : 'Stack'}:{' '}
                <strong className="font-mono font-bold text-stone-900 dark:text-white">
                  {st.name}
                </strong>
              </span>
              <span className="text-[11px] text-stone-400 dark:text-slate-500">
                {st.items.length} {st.items.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            <IsoScene
              compact
              scene={{
                blocks,
                pads,
                tracks,
                ariaLabel: `Isometric ${isQueue ? 'queue' : 'stack'} ${st.name}`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
