'use client';

import React from 'react';
import type { DiagramLinkedList } from '@/lib/trace/diagram-parser';
import {
  IsoScene,
  type IsoBlockActor,
  type IsoEdgeActor,
  type IsoPadActor,
} from '@/components/iso-engine/IsoPrimitives';

interface LinkedListDiagramProps {
  lists: DiagramLinkedList[];
}

export function LinkedListDiagram({ lists }: LinkedListDiagramProps) {
  if (!lists || lists.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 dark:border-white/10 p-4 text-xs italic text-stone-500 dark:text-slate-400">
        No linked list structures active in memory.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 w-full">
      {lists.map((list, lIdx) => {
        const visibleNodes = list.nodes.slice(0, 10);
        const stepX = 1.62;

        const blocks: IsoBlockActor[] = visibleNodes.map((node, nIdx) => {
          const hasPtr = node.pointers.length > 0;
          return {
            id: `ll-${lIdx}-${node.id}`,
            gx: nIdx * stepX,
            gy: 0,
            w: 0.92,
            d: 0.92,
            height: 23,
            lift: hasPtr ? 13 : 0,
            tone: hasPtr ? 'active' : 'neutral',
            label: node.val,
            subLabel: `#${node.id}`,
            pointerLabels: hasPtr ? node.pointers : undefined,
          };
        });

        const edges: IsoEdgeActor[] = [];
        const pads: IsoPadActor[] = [];
        const nullGx = visibleNodes.length * stepX;

        visibleNodes.forEach((node, nIdx) => {
          const isLast = nIdx === visibleNodes.length - 1;
          if (!isLast) {
            const active =
              node.pointers.length > 0 || visibleNodes[nIdx + 1]?.pointers.length > 0;
            edges.push({
              id: `lle-${lIdx}-${nIdx}`,
              from: { gx: nIdx * stepX + 0.46, gy: 0.46, gz: 11 },
              to: { gx: (nIdx + 1) * stepX + 0.46, gy: 0.46, gz: 11 },
              state: active ? 'active' : 'neutral',
              directed: true,
            });
          } else if (!node.nextId) {
            pads.push({
              id: `ll-null-${lIdx}`,
              gx: nullGx,
              gy: 0.05,
              w: 0.82,
              d: 0.82,
              tone: 'accent',
              dashed: true,
              label: 'null',
            });
            edges.push({
              id: `lle-null-${lIdx}`,
              from: { gx: nIdx * stepX + 0.46, gy: 0.46, gz: 11 },
              to: { gx: nullGx + 0.41, gy: 0.46, gz: 2 },
              state: 'dashed',
              directed: true,
            });
          }
        });

        return (
          <div key={`${list.name}-${lIdx}`} className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5 text-xs">
              <span className="font-semibold text-stone-500 dark:text-slate-400">
                Linked List:{' '}
                <strong className="font-mono font-bold text-stone-900 dark:text-white">
                  {list.name}
                </strong>
              </span>
              <span className="text-[11px] text-stone-400 dark:text-slate-500">
                {list.nodes.length} {list.nodes.length === 1 ? 'node' : 'nodes'}
              </span>
            </div>

            <IsoScene
              compact
              scene={{
                blocks,
                edges,
                pads,
                ariaLabel: `Isometric linked list ${list.name}`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
