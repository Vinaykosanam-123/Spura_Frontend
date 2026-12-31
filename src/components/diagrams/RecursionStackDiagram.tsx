'use client';

import React from 'react';
import type { MemoryStackFrame, RecursionTreeNode } from '@/lib/trace/diagram-parser';

interface RecursionStackDiagramProps {
  recursionRoot: RecursionTreeNode;
  callStackFrames: MemoryStackFrame[];
}

function TreeBranch({ node }: { node: RecursionTreeNode }) {
  const pillStyle =
    node.status === 'active'
      ? 'bg-amber-500/20 border-amber-500 text-amber-900 dark:text-amber-200 shadow-xs'
      : node.status === 'returned'
        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-900 dark:text-emerald-200'
        : 'bg-indigo-500/12 border-indigo-500/30 text-indigo-900 dark:text-indigo-200';

  const dotColor =
    node.status === 'active'
      ? 'bg-amber-500'
      : node.status === 'returned'
        ? 'bg-emerald-500'
        : 'bg-indigo-400';

  return (
    <div className={node.depth > 1 ? 'ml-4 pl-3 border-l border-slate-300/70 dark:border-white/15' : ''}>
      <div className="my-1.5 flex flex-wrap items-center gap-1.5">
        <span
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono text-[11.5px] font-bold ${pillStyle}`}
        >
          <span className={`h-2 w-2 rounded-full ${dotColor}`} />
          <span>
            {node.name}
            {node.args}
          </span>
        </span>

        {node.status === 'active' && (
          <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-wider text-slate-950">
            RUNNING
          </span>
        )}
        {node.status === 'returned' && node.returnValue !== undefined && (
          <span className="rounded-md bg-emerald-500/20 border border-emerald-500/35 px-2 py-0.5 font-mono text-[11px] font-extrabold text-emerald-800 dark:text-emerald-300">
            ↩ {node.returnValue}
          </span>
        )}
      </div>

      {node.children.length > 0 && (
        <div>
          {node.children.map((child) => (
            <TreeBranch key={child.id} node={child} />
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Synced Live Recursion Call Stack (RAM LIFO frames) + Visual Recursion Tree.
 * Shows learners exactly how recursive calls stack up in memory and unwind with return values.
 */
export function RecursionStackDiagram({
  recursionRoot,
  callStackFrames,
}: RecursionStackDiagramProps) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 dark:border-white/10 bg-gradient-to-br from-slate-50 via-[#F4F7FB] to-indigo-50/40 dark:from-[#070B14] dark:via-[#0A101D] dark:to-[#0C1324]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0B1120]/90 px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-5 items-center rounded-md bg-amber-500/15 border border-amber-500/30 px-1.5 font-mono text-[10px] font-extrabold text-amber-700 dark:text-amber-300">
            RECURSION MEMORY
          </span>
          <strong className="font-semibold text-slate-900 dark:text-white">
            Live Call Stack &amp; Recursion Tree
          </strong>
        </div>
        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
          Stack Depth: <strong className="text-amber-600 dark:text-amber-300">{callStackFrames.length}</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 dark:divide-white/10">
        {/* Left: Live Call Stack (LIFO) */}
        <div className="p-3.5 space-y-2">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Call Stack (Top = Executing Now)
          </div>
          <div className="space-y-1.5">
            {callStackFrames.map((frame, idx) => (
              <div
                key={`${frame.name}-${frame.line}-${idx}`}
                className={`rounded-xl border px-3 py-2 text-xs transition-all ${
                  frame.isActive
                    ? 'bg-amber-500/15 border-amber-500/50 shadow-xs'
                    : 'bg-white/80 dark:bg-[#0F172A]/80 border-slate-200 dark:border-white/10 opacity-80'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {frame.name}() <span className="text-[10.5px] font-normal text-slate-500">:L{frame.line}</span>
                  </span>
                  {frame.returnValue !== undefined ? (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
                      returns {frame.returnValue}
                    </span>
                  ) : frame.isActive ? (
                    <span className="rounded bg-amber-500 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-slate-950">
                      TOP
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-indigo-600 dark:text-indigo-300">
                      waiting
                    </span>
                  )}
                </div>
                {frame.vars.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {frame.vars.slice(0, 5).map((v) => (
                      <span
                        key={v.name}
                        className="rounded-md bg-slate-100 dark:bg-[#080D18] border border-slate-200/80 dark:border-white/10 px-1.5 py-0.5 font-mono text-[10.5px] text-slate-700 dark:text-slate-300"
                      >
                        {v.name}=<strong>{v.displayValue}</strong>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Right: Visual Recursion Tree */}
        <div className="p-3.5 space-y-1.5 overflow-x-auto">
          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Recursion Call Tree
          </div>
          <TreeBranch node={recursionRoot} />
        </div>
      </div>
    </div>
  );
}
