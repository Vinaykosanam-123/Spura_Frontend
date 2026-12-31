'use client';

import React, { useState } from 'react';
import type { MemorySnapshot } from '@/lib/trace/diagram-parser';

interface LiveMemoryPanelProps {
  snapshot: MemorySnapshot;
  defaultOpen?: boolean;
}

/**
 * Live Stack vs. Heap RAM Inspector — shows learners exactly what lives on the
 * Call Stack (primitives + references @id) vs Heap Memory (arrays, TreeNode, ListNode, HashMap).
 */
export function LiveMemoryPanel({ snapshot, defaultOpen = false }: LiveMemoryPanelProps) {
  const [open, setOpen] = useState(defaultOpen);

  if (snapshot.frames.length === 0 && snapshot.heapEntries.length === 0) return null;

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/90 dark:border-white/10 bg-white dark:bg-[#0B1120]">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left hover:bg-slate-50 dark:hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-2 text-xs">
          <span className="inline-flex h-5 items-center rounded-md bg-emerald-500/15 border border-emerald-500/30 px-1.5 font-mono text-[10px] font-extrabold text-emerald-700 dark:text-emerald-300">
            LIVE RAM
          </span>
          <span className="font-bold text-slate-900 dark:text-white">
            Stack ({snapshot.frames.length}) vs. Heap ({snapshot.heapEntries.length})
          </span>
        </div>
        <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {open ? 'Hide RAM ▴' : 'Inspect RAM ▾'}
        </span>
      </button>

      {open && (
        <div className="grid grid-cols-1 md:grid-cols-2 border-t border-slate-200/80 dark:border-white/10 divide-y md:divide-y-0 md:divide-x divide-slate-200/80 dark:divide-white/10 bg-[#F8FAFC] dark:bg-[#070B14]">
          {/* STACK MEMORY */}
          <div className="p-3 space-y-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
              Stack Memory (Frames &amp; Local Vars)
            </div>
            <div className="space-y-1.5">
              {snapshot.frames.map((frame, idx) => (
                <div
                  key={`${frame.name}-${idx}`}
                  className={`rounded-lg border p-2 text-xs ${
                    frame.isActive
                      ? 'bg-white dark:bg-[#0F172A] border-amber-500/45'
                      : 'bg-slate-100/70 dark:bg-[#0B1120] border-slate-200 dark:border-white/10 opacity-75'
                  }`}
                >
                  <div className="font-mono text-[11px] font-bold text-slate-900 dark:text-white mb-1">
                    {frame.name}() <span className="text-slate-400 font-normal">:L{frame.line}</span>
                  </div>
                  {frame.vars.length === 0 ? (
                    <div className="text-[11px] italic text-slate-400">No local variables</div>
                  ) : (
                    <div className="space-y-1">
                      {frame.vars.map((v) => (
                        <div
                          key={v.name}
                          className={`flex items-center justify-between gap-2 rounded px-2 py-0.5 font-mono text-[11px] ${
                            v.changed
                              ? 'bg-amber-500/15 text-amber-900 dark:text-amber-200'
                              : 'text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          <span className="font-semibold">{v.name}</span>
                          {v.isRef ? (
                            <span className="rounded bg-indigo-500/15 border border-indigo-500/30 px-1.5 py-0.2 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                              → Heap @{v.refId}
                            </span>
                          ) : (
                            <span className="font-extrabold">{v.displayValue}</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* HEAP MEMORY */}
          <div className="p-3 space-y-2">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
              Heap Memory (Arrays, Nodes &amp; Maps)
            </div>
            {snapshot.heapEntries.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 dark:border-white/10 p-3 text-center text-xs italic text-slate-400">
                No heap objects allocated yet.
              </div>
            ) : (
              <div className="space-y-1.5">
                {snapshot.heapEntries.map((obj) => (
                  <div
                    key={obj.id}
                    className={`rounded-lg border p-2 text-xs ${
                      obj.mutated
                        ? 'bg-amber-500/10 border-amber-500/45'
                        : obj.isNew
                          ? 'bg-emerald-500/10 border-emerald-500/45'
                          : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-900 dark:text-white">
                        <span className="rounded bg-indigo-500/15 px-1.5 py-0.2 text-[10px] text-indigo-700 dark:text-indigo-300">
                          @{obj.id}
                        </span>
                        <span>{obj.label}</span>
                      </span>
                      <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                        {obj.kind}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-600 dark:text-slate-300 break-all">
                      {obj.preview}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
