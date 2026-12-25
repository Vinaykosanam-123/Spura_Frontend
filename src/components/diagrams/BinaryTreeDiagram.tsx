'use client';

import React from 'react';
import type { DiagramTree, DiagramTreeNode } from '@/lib/trace/diagram-parser';
import {
  IsoScene,
  type IsoBlockActor,
  type IsoEdgeActor,
  type IsoPadActor,
} from '@/components/iso-engine/IsoPrimitives';

interface BinaryTreeDiagramProps {
  trees: DiagramTree[];
}

export function BinaryTreeDiagram({ trees }: BinaryTreeDiagramProps) {
  if (!trees || trees.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-stone-300 dark:border-white/10 p-4 text-xs italic text-stone-500 dark:text-slate-400">
        No binary tree structures active in memory.
      </div>
    );
  }

  const buildIsoTreeActors = (rootId: string, nodes: Record<string, DiagramTreeNode>) => {
    const coords = new Map<string, { gx: number; gy: number; node: DiagramTreeNode }>();
    const rawEdges: Array<{ from: string; to: string; active: boolean }> = [];
    const visited = new Set<string>();
    let inorderRank = 0;

    const walk = (id: string | null, depth: number) => {
      if (!id || !nodes[id] || visited.has(id) || depth > 8) return;
      visited.add(id);
      const node = nodes[id];
      if (node.leftId && nodes[node.leftId]) {
        walk(node.leftId, depth + 1);
      }
      const gx = inorderRank * 1.15;
      const gy = depth * 1.75;
      inorderRank += 1;
      coords.set(id, { gx, gy, node });

      if (node.rightId && nodes[node.rightId]) {
        walk(node.rightId, depth + 1);
      }
    };

    walk(rootId, 0);

    const blocks: IsoBlockActor[] = [];
    const edges: IsoEdgeActor[] = [];
    const pads: IsoPadActor[] = [];

    for (const [id, { gx, gy, node }] of coords.entries()) {
      const hasPointers = node.pointers.length > 0;
      blocks.push({
        id,
        gx,
        gy,
        w: 0.9,
        d: 0.9,
        height: 23,
        lift: hasPointers ? 13 : 0,
        tone: hasPointers ? 'active' : 'neutral',
        label: String(node.val),
        pointerLabels: hasPointers ? node.pointers : undefined,
      });

      if (node.leftId && coords.has(node.leftId)) {
        const child = coords.get(node.leftId)!;
        const active = hasPointers || child.node.pointers.length > 0;
        rawEdges.push({ from: id, to: node.leftId, active });
        edges.push({
          id: `e-${id}-L`,
          from: { gx: gx + 0.45, gy: gy + 0.45, gz: 4 },
          to: { gx: child.gx + 0.45, gy: child.gy + 0.45, gz: 4 },
          state: active ? 'active' : 'neutral',
        });
      } else if (hasPointers && !node.leftId) {
        const padId = `null-L-${id}`;
        const padGx = gx - 0.75;
        const padGy = gy + 1.45;
        pads.push({
          id: padId,
          gx: padGx,
          gy: padGy,
          w: 0.72,
          d: 0.72,
          tone: 'neutral',
          dashed: true,
          label: 'null',
        });
        edges.push({
          id: `e-${id}-nullL`,
          from: { gx: gx + 0.45, gy: gy + 0.45, gz: 3 },
          to: { gx: padGx + 0.36, gy: padGy + 0.36, gz: 1 },
          state: 'dashed',
        });
      }

      if (node.rightId && coords.has(node.rightId)) {
        const child = coords.get(node.rightId)!;
        const active = hasPointers || child.node.pointers.length > 0;
        rawEdges.push({ from: id, to: node.rightId, active });
        edges.push({
          id: `e-${id}-R`,
          from: { gx: gx + 0.45, gy: gy + 0.45, gz: 4 },
          to: { gx: child.gx + 0.45, gy: child.gy + 0.45, gz: 4 },
          state: active ? 'active' : 'neutral',
        });
      } else if (hasPointers && !node.rightId) {
        const padId = `null-R-${id}`;
        const padGx = gx + 0.85;
        const padGy = gy + 1.45;
        pads.push({
          id: padId,
          gx: padGx,
          gy: padGy,
          w: 0.72,
          d: 0.72,
          tone: 'accent',
          dashed: true,
          label: 'null',
        });
        edges.push({
          id: `e-${id}-nullR`,
          from: { gx: gx + 0.45, gy: gy + 0.45, gz: 3 },
          to: { gx: padGx + 0.36, gy: padGy + 0.36, gz: 1 },
          state: 'dashed',
        });
      }
    }

    return { blocks, edges, pads, nodeCount: blocks.length };
  };

  return (
    <div className="flex flex-col gap-4 w-full">
      {trees.map((tree, idx) => {
        const { blocks, edges, pads, nodeCount } = buildIsoTreeActors(tree.rootId, tree.nodes);
        return (
          <div key={`${tree.name}-${idx}`} className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5 text-xs">
              <span className="text-stone-500 dark:text-slate-400 font-semibold">
                Binary Tree:{' '}
                <strong className="font-mono font-bold text-stone-900 dark:text-white">
                  {tree.name}
                </strong>
              </span>
              <span className="text-[11px] text-stone-400 dark:text-slate-500">
                {nodeCount} {nodeCount === 1 ? 'node' : 'nodes'}
              </span>
            </div>

            <IsoScene
              compact
              scene={{
                blocks,
                edges,
                pads,
                ariaLabel: `Isometric binary tree ${tree.name}`,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
