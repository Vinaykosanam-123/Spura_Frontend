'use client';

import React from 'react';
import type { DiagramDpTable } from '@/lib/trace/diagram-parser';

interface DpTableDiagramProps {
  tables: DiagramDpTable[];
  activeLineText?: string;
}

export function DpTableDiagram({ tables, activeLineText }: DpTableDiagramProps) {
  if (!tables || tables.length === 0) return null;

  return (
    <div className="space-y-3">
      {tables.map((tbl) => (
        <div
          key={`${tbl.id}-${tbl.name}`}
          className="overflow-hidden rounded-xl border border-slate-200/90 dark:border-white/10 bg-gradient-to-br from-slate-50 via-[#F4F7FB] to-indigo-50/40 dark:from-[#070B14] dark:via-[#0A101D] dark:to-[#0C1324]"
        >
          {/* Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 dark:border-white/10 bg-white/80 dark:bg-[#0B1120]/90 px-3.5 py-2 text-xs">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 items-center rounded-md bg-indigo-500/15 border border-indigo-500/30 px-1.5 font-mono text-[10px] font-extrabold text-indigo-700 dark:text-indigo-300">
                {tbl.is2D ? '2D DP TABLE' : '1D DP TABLE'}
              </span>
              <strong className="font-mono font-bold text-slate-900 dark:text-white">
                {tbl.name}
              </strong>
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                {tbl.is2D ? `${tbl.rows} × ${tbl.cols}` : `len ${tbl.cols}`}
              </span>
            </div>

            {tbl.changedSummary && (
              <span className="rounded-lg bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800 dark:text-amber-300">
                ⚡ {tbl.changedSummary}
              </span>
            )}
          </div>

          {/* Live Transition Formula Banner when active line assigns into this DP table */}
          {activeLineText && new RegExp(`\\b${tbl.name}\\s*\\[`).test(activeLineText) && (
            <div className="border-b border-slate-200/70 dark:border-white/10 bg-indigo-500/[0.06] dark:bg-indigo-500/[0.08] px-3.5 py-1.5 flex items-center gap-2 text-[11.5px] font-mono">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-300 shrink-0">
                Transition:
              </span>
              <span className="text-slate-800 dark:text-amber-200 truncate">
                {activeLineText.trim()}
              </span>
            </div>
          )}

          {/* Grid Body */}
          <div className="overflow-x-auto p-3.5">
            <table className="border-separate border-spacing-1.5 mx-auto">
              <thead>
                <tr>
                  {tbl.is2D && (
                    <th className="px-1.5 py-1 text-[10px] font-mono font-bold text-slate-400">
                      {tbl.rowPointer?.name ?? 'i'}\{tbl.colPointer?.name ?? 'j'}
                    </th>
                  )}
                  {Array.from({ length: tbl.cols }, (_, c) => {
                    const isColActive = tbl.colPointer?.index === c;
                    return (
                      <th
                        key={c}
                        className={`px-2 py-0.5 text-center font-mono text-[10.5px] rounded-md ${
                          isColActive
                            ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 font-extrabold'
                            : 'text-slate-400 dark:text-slate-500 font-semibold'
                        }`}
                      >
                        [{c}]
                        {isColActive && tbl.colPointer ? ` ${tbl.colPointer.name}` : ''}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {tbl.cells.map((row, rIdx) => {
                  const isRowActive = tbl.rowPointer?.index === rIdx;
                  return (
                    <tr key={rIdx}>
                      {tbl.is2D && (
                        <th
                          className={`px-2 py-1 text-right font-mono text-[10.5px] rounded-md ${
                            isRowActive
                              ? 'bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 font-extrabold'
                              : 'text-slate-400 dark:text-slate-500 font-semibold'
                          }`}
                        >
                          [{rIdx}]
                          {isRowActive && tbl.rowPointer ? ` ${tbl.rowPointer.name}` : ''}
                        </th>
                      )}
                      {row.map((cell) => {
                        const isFilled =
                          cell.value !== '0' &&
                          cell.value !== 'null' &&
                          cell.value !== 'None' &&
                          cell.value !== '-1' &&
                          cell.value !== 'false';
                        return (
                          <td
                            key={`${cell.row}-${cell.col}`}
                            className={`min-w-[44px] h-11 px-2 text-center font-mono text-xs font-extrabold rounded-xl border transition-all ${
                              cell.changed
                                ? 'bg-amber-500/25 border-amber-500 text-amber-950 dark:text-amber-200 shadow-sm scale-105'
                                : cell.isCurrent
                                  ? 'bg-indigo-500/20 border-indigo-400 text-indigo-950 dark:text-indigo-200'
                                  : isFilled
                                    ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-900 dark:text-emerald-200'
                                    : 'bg-white/90 dark:bg-[#0F172A] border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400'
                            }`}
                          >
                            {cell.changed && cell.prevValue !== null ? (
                              <div className="flex flex-col items-center leading-tight">
                                <span className="text-[9px] line-through opacity-55">
                                  {cell.prevValue}
                                </span>
                                <span>{cell.value}</span>
                              </div>
                            ) : (
                              cell.value
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ))}
    </div>
  );
}
